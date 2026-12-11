"""python3 -m unittest discover -s tests (depuis builder/). Les tests du pack exigent le cache local."""
import copy
import json
import tempfile
import unittest
from pathlib import Path

from progression_builder import __main__ as cli
from progression_builder import wikitext
from progression_builder.base import match_rows
from progression_builder.wrappers import wiki_tables
from progression_builder.check import KINDS, check
from progression_builder.generate import Generator, Output, classify, fill_count, nearest
from progression_builder.wrappers.wiki_achievements import WikiAchievements
from progression_builder.objects import complete
from progression_builder.wrappers.wiki_recipes import parse as parse_forge
from progression_builder.wrappers.wiki_rewards import parse as parse_reward
from progression_builder.wrappers.recipes import simplify
from progression_builder.wrappers.timers import cycle_of
from progression_builder.sources import SourceError, Sources

CONFIG = cli.load(cli.ROOT / "builder/config/seasons-of-the-dragons.json")
CACHE = cli.ROOT / "samples/builder"


class Units(unittest.TestCase):
    def test_fill_count(self):
        self.assertEqual(fill_count("Open  chests.", 5), "Open 5 chests.")
        self.assertEqual(fill_count("Ouvrir \xa0coffres.", 5), "Ouvrir 5 coffres.")
        self.assertEqual(fill_count("Complete it.", 5), "Complete it.")

    def test_classify(self):
        self.assertEqual(classify("Ore Miner: Dry Top")[0], "GATHER")
        self.assertEqual(classify("Practiced Seeker")[0], "OTHER")

    def test_nearest(self):
        self.assertEqual(nearest([0, 0], [{"id": 1, "coord": [5, 5]}, {"id": 2, "coord": [1, 1]}]), 2)
        self.assertIsNone(nearest([0, 0], []))

    def test_wikitext(self):
        text = "{{Achievement table row\n| id = 7\n| name = A\n| objectives = #achievement8 #achievement9 #achievement8\n}}"
        self.assertEqual(wikitext.members(wikitext.achievement_rows(text)[7]), [8, 9])
        box = wikitext.infobox("{{Event infobox\n| coordinates = [1,2.5]\n| requires = lws3, HoT\n}}", "Event")
        self.assertEqual(wikitext.coordinates(box), [1, 2.5])
        self.assertEqual(wikitext.requires(box), ["hot", "lws3"])

    def test_duplicate_key(self):
        with self.assertRaises(ValueError):
            json.loads('{"a":1,"a":2}', object_pairs_hook=cli.unique)

    def test_merge(self):
        manual = {k: {} for k in KINDS}
        manual["locations"] = {"x": "manuel"}
        merged = cli.merge(manual, Output(files={"a": {"locations": {"x": "généré"}}}))
        self.assertEqual(merged["locations"]["x"], "manuel")
        with self.assertRaises(ValueError):
            cli.merge(manual, Output(files={"a": {"unlocks": {"u": 1}}, "b": {"unlocks": {"u": 2}}}))

    def test_cycle(self):
        seq = {"partial": [{"r": 0, "d": 10}], "pattern": [{"r": 2, "d": 15}, {"r": 3, "d": 5}, {"r": 0, "d": 100}]}
        self.assertEqual(cycle_of(seq, {2, 3}), {"lead": [{"open": False, "minutes": 10}],
                                                  "pattern": [{"open": True, "minutes": 20}, {"open": False, "minutes": 100}]})

    def test_wiki_objectives(self):
        w = WikiAchievements.__new__(WikiAchievements)
        w.rows = {1: {"objectives": "[[P#achievement2|B]]\n[[P#achievement99|C]]\n[[Q#D|D]]\n[[P#achievement98|?]]"},
                  2: {"objectives": "[[Lion's Arch]] [[Claypool]]"}}
        names = {"C": [3], "D": [4], "Claypool": [5]}
        self.assertEqual(w.objectives(1, names, {2, 3, 4, 5}),
                         {"members": [2, 3, 4], "repaired": [[99, 3]], "unresolved": ["P#achievement98"]})
        self.assertEqual(w.objectives(2, names, {5}), {"steps": ["Lion's Arch", "Claypool"]})

    def test_recipe(self):
        raw = {"id": 1, "disciplines": ["Chef"], "min_rating": 50, "output_item_id": 9, "output_item_count": 2, "flags": ["LearnedFromItem"],
               "ingredients": [{"type": "Item", "id": 3, "count": 4}]}
        self.assertEqual(simplify(raw), {"id": 1, "disciplines": ["Chef"], "rating": 50, "output": {"item": 9, "count": 2},
                                         "ingredients": [{"type": "Item", "id": 3, "count": 4}], "sheet": True})

    def test_ask_cached_by_value(self):
        with tempfile.TemporaryDirectory() as d:
            s = Sources(Path(d))
            asked = []

            def ask(query, fields, page):
                asked.append(query)
                return {"P#1": {"F": [1]}}
            s.wiki_ask = ask
            self.assertEqual(s.wiki_ask_each("", "F", [1, 2], ["F"]), {1: {"P#1": {"F": [1]}}, 2: {}})
            s.wiki_ask_each("", "F", [2, 1], ["F"])
            self.assertEqual(asked, ["[[F::1||2]]"])

    def test_forge_recipe(self):
        one = {"Has ingredient index": {"item": [1]}, "Has ingredient quantity": {"item": [4]},
               "Has ingredient name": {"item": [{"fulltext": "X"}]}, "Has ingredient id": {"item": [7]}}
        got = parse_forge("P#recipe1", {"Has output game id": [9], "Has output quantity": [1, 3], "Has ingredient with id": [one]})
        self.assertEqual(got, {"page": "P", "outputs": [9], "count": None, "ingredients": [{"name": "X", "count": 4, "id": 7}]})

    def test_complete(self):
        def item(i, **more):
            return {"id": i, "name": {"en": str(i)}, "tradable": False, **more}

        def recipe(*ids):
            return {"ingredients": [{"id": x} for x in ids]}
        by_id = {x["id"]: x for x in (item(1, forge=[recipe(2, 3), recipe(2, 4)]), item(2, tradable=True), item(3), item(4, vendors=[{}]),
                                      item(5, forge=[recipe(5)]))}
        self.assertEqual(complete(1, by_id), set())  # la seconde recette suffit
        self.assertEqual(complete(3, by_id), {3})
        self.assertEqual(complete(5, by_id), {5})  # recette qui se contient elle-même

    def test_reward(self):
        values = {"Rewards item": [], "Rewarded by": [{"fulltext": "Auric Basin"}], "Has rewarded item quantity": ["1"],
                  "Has rewarded item chance": ["Guaranteed"], "Has availability": ["Current"]}
        self.assertEqual(parse_reward("x#1", values, "Rewarded by", "REWARD"), {"how": "REWARD", "page": "Auric Basin", "count": "1", "chance": "Guaranteed"})
        self.assertIsNone(parse_reward("x#1", {**values, "Has availability": ["Historical"]}, "Rewarded by", "REWARD"))

    def test_match_rows(self):
        rows = [{"label": "Alpha (skin)"}, {"label": "Beta", "hint": "Find it."}, {"label": "Gamma", "links": ["Dry Top"]}]
        self.assertEqual(match_rows(["Alpha", "Find it.", "Go to Dry Top"], rows, []), {0: (0, "name"), 1: (1, "name"), 2: (2, "position")})
        # Rien ne confirme l'ordre, malgré un nombre de lignes égal.
        self.assertEqual(match_rows(["x", "y", "z"], rows, []), {})
        # Un nom contredit l'ordre.
        self.assertEqual(match_rows(["Beta", "Go to Dry Top", "Dry Top"], rows, []), {0: (1, "name")})
        # Ordre explicite du wiki.
        self.assertEqual(match_rows(["Beta", "Alpha", "Go to Dry Top"], rows, [1, 0, 2])[2], (2, "position"))
        # Nombre de lignes différent.
        self.assertEqual(match_rows(["autre"], rows, []), {})

    def test_tables(self):
        text = "{{collection table header|col1=Zone}}\n{{collection table row|[[X|Y]]|col1=[[Z]]|near {{waypoint|W}} and [[N]].}}"
        self.assertEqual(wiki_tables.rows(text), [{"label": "Y", "columns": {"Zone": "Z"}, "waypoints": ["W"], "links": ["X", "N", "Z"]}])

    def test_section(self):
        self.assertEqual(wikitext.section("== A ==\nx\n=== B ===\ny\n== C ==\nz", "a").strip(), "x\n=== B ===\ny")

    def test_plain_link(self):
        self.assertEqual(wikitext.plain_link("[[A (b)|c]]"), "A (b)")

    def test_budget(self):
        with tempfile.TemporaryDirectory() as d, self.assertRaises(SourceError):
            Sources(Path(d), budget=0).api("/v2/maps")

    def test_page_kept_when_revision_unchanged(self):
        with tempfile.TemporaryDirectory() as d:
            s = Sources(Path(d), max_age=7)
            for title, revision in (("A", 5), ("B", 5)):
                s.save_page(title, {"title": title, "page": title, "revision": revision, "checked": "2020-01-01", "text": "ancien"})
            asked = []

            def query(titles, params):
                asked.append((params["prop"], titles))
                if params["prop"] == "info":
                    return {t: (t, {"lastrevid": {"A": 5, "B": 6}[t]}) for t in titles}
                return {t: (t, {"revisions": [{"revid": 6, "slots": {"main": {"content": "neuf"}}}]}) for t in titles}
            s._wiki_query = query
            self.assertEqual(s.wiki(["A", "B"]), {"A": "ancien", "B": "neuf"})
            self.assertEqual(asked, [("info", ["A", "B"]), ("revisions", ["B"])])
            asked.clear()
            s.wiki(["A", "B"])
            self.assertEqual(asked, [("info", []), ("revisions", [])])

    def test_offline(self):
        with tempfile.TemporaryDirectory() as d, self.assertRaises(SourceError):
            Sources(Path(d), offline=True).api("/v2/maps")


@unittest.skipUnless(CACHE.exists(), "cache absent : lancer d'abord le générateur")
class Reference(unittest.TestCase):
    """Les métas écrits à la main servent de référence : le générateur ne les voit pas."""

    @classmethod
    def setUpClass(cls):
        cls.manual = cli.load_manual(cli.ROOT / CONFIG["pack"])
        blind = {**cls.manual, "objectives": {}, "actions": {}}
        cls.out = Generator(Sources(CACHE, offline=True), CONFIG, blind).run()

    def test_matches_manual(self):
        made = {k: v for d in self.out.files.values() for k, v in d.get("objectives", {}).items()}
        for meta in ("ach-5742", "ach-6024"):
            want = self.manual["objectives"][meta]
            self.assertEqual({**made[meta], "members": sorted(made[meta]["members"])}, {**want, "members": sorted(want["members"])})
            for kid in want["members"]:
                self.assertEqual(made[kid], self.manual["objectives"][kid])

    def test_every_child_has_an_action(self):
        for d in self.out.files.values():
            served = {c["objective"] for a in d["actions"].values() for c in a["contributes"]}
            for o in d["objectives"].values():
                self.assertLessEqual(set(o.get("members", [])), served)

    def test_no_action_without_access(self):
        """Tout ce pack dépend d'un épisode : une action sans condition serait recommandée à tort."""
        for d in self.out.files.values():
            for key, a in d["actions"].items():
                self.assertTrue(a["conditions"]["all"], key)

    def test_deterministic(self):
        again = Generator(Sources(CACHE, offline=True), CONFIG, {**self.manual, "objectives": {}, "actions": {}}).run()
        self.assertEqual(cli.dump(again.files), cli.dump(self.out.files))
        self.assertEqual(again.texts, self.out.texts)


class Check(unittest.TestCase):
    def setUp(self):
        self.api = {1: {"name": "A", "tiers": [{"count": 2}]}}
        self.pack = {"pack": {"languages": ["fr"]}, "sources": {"s": {}}, "unlocks": {}, "events": {},
                     "locations": {"l": {"waypoints": [9]}},
                     "objectives": {"ach-1": {"api": 1, "name": "A", "tiers": [2]}},
                     "actions": {"a": {"repeat": {"limit": "UNLIMITED"}, "conditions": {"all": []}, "location": "l",
                                       "contributes": [{"objective": "ach-1", "amount": 1}], "sources": ["s"]}}}
        self.texts = {"fr": {"actions.a.title": "x"}}

    def test_valid(self):
        self.assertEqual(check(self.pack, self.texts, self.api, {9}), [])

    def test_rejects(self):
        cases = {
            "absent de l'API": lambda p: p["objectives"]["ach-1"].update(api=2),
            "nom différent": lambda p: p["objectives"]["ach-1"].update(name="B"),
            "paliers différents": lambda p: p["objectives"]["ach-1"].update(tiers=[3]),
            "aucune action": lambda p: p["actions"].clear(),
            "waypoint 8": lambda p: p["locations"]["l"].update(waypoints=[8]),
            "unlocks/x inconnu": lambda p: p["actions"]["a"].update(conditions={"all": [{"any": ["unlock:x"]}]}),
            "sans source": lambda p: p["actions"]["a"].update(sources=[]),
            "limite périodique": lambda p: p["actions"]["a"].update(repeat={"limit": "LIMITED"}),
            "cycle :": lambda p: p["objectives"]["ach-1"].update(members=["ach-1"], completion="ANY"),
        }
        for text, edit in cases.items():
            with self.subTest(text):
                p = copy.deepcopy(self.pack)
                edit(p)
                self.assertTrue(any(text in e for e in check(p, self.texts, self.api, {9})))


if __name__ == "__main__":
    unittest.main()
