"""python3 -m unittest discover -s tests (depuis builder/). Les tests du pack exigent le cache local."""
import copy
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from progression_builder import __main__ as cli
from progression_builder import activities, catalogue, events, vault, wikitext
from progression_builder import compile as packer
from progression_builder.base import match_rows, wiki_record, wiki_tiers
from progression_builder.wrappers import wiki_contents, wiki_tables
from progression_builder.check import KINDS, check, cycles
from progression_builder.generate import Generator, Output, classify, by_distance, fill_count
from progression_builder.wrappers.wiki_achievements import WikiAchievements
from progression_builder.objects import complete
from progression_builder.wrappers.wiki_recipes import parse as parse_forge
from progression_builder.wrappers.wiki_rewards import parse as parse_reward
from progression_builder.wrappers.recipes import simplify
from progression_builder.wrappers.timers import cycle_of
from progression_builder.wrappers.wiki_pages import WikiPages
from progression_builder.wrappers.wiki_stories import WikiStories
from progression_builder.sources import Missing, SourceError, Sources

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

    def test_by_distance(self):
        self.assertEqual(by_distance([0, 0], [{"id": 1, "coord": [5, 5]}, {"id": 2, "coord": [1, 1]}]), [2, 1])
        self.assertEqual(by_distance([0, 0], []), [])

    def test_wiki_links(self):
        class Pages:
            load = staticmethod(lambda titles: None)
            text = staticmethod({"A": "x [[fr:B]]", "L": "y"}.get)
        records = [{"id": 1, "wiki": {"article": "A#S", "pages": ["L"]}}, {"id": 2, "wiki": {"pages": ["L"]}}, {"id": 3, "wiki": {"article": "Absente"}}, {"id": 4}]
        self.assertEqual(catalogue.wiki_links(records, Pages()), {"ach-1": {"en": "A#S", "fr": "B"}, "ach-2": {"en": "L"}})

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

    def test_story_steps(self):
        """Un lien ne compte que s'il est réciproque ; une fiche d'un autre ID est écartée."""
        def page(i, prev, following):
            return f"{{{{Story infobox\n| id = {i}\n| prev = {prev}\n| next = {following}\n}}}}"
        pages = WikiPages(None)
        pages.load = lambda titles: None
        pages.texts = {"A": page(1, "", "B"), "B": page(2, "A", "C"), "C": page(3, "X", ""), "D": page(9, "C", "")}
        steps = WikiStories(pages, {1: ["absent", "A"], 2: ["B"], 3: ["C"], 4: ["D"]})
        self.assertEqual(sorted(steps.steps), [1, 2, 3])
        self.assertEqual(steps.following(), {1: 2})

    def test_cycles(self):
        self.assertEqual(cycles({"a": ["b"], "b": ["c"], "c": []}), [])
        self.assertEqual(cycles({"a": ["b"], "b": ["c"], "c": ["b"]}), [["b", "c", "b"]])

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

    def test_vanished_data_is_kept(self):
        """Une donnée connue qui disparaît arrête tout au lieu d'être effacée."""
        with tempfile.TemporaryDirectory() as d:
            s = Sources(Path(d), max_age=7)
            s._download = lambda url: {"x": 1}
            self.assertEqual(s.get("u"), {"x": 1})
            path = s._path("", "u")
            path.write_text(json.dumps({**json.loads(path.read_text()), "fetched": "2020-01-01"}))
            before = path.read_text()
            s._download = lambda url: None
            with self.assertRaises(SourceError) as caught:
                s.get("u")
            self.assertNotIsInstance(caught.exception, Missing)
            self.assertEqual(path.read_text(), before)
            with self.assertRaises(Missing):  # jamais connue : simple absence
                s.get("v")

    def test_vanished_page_is_kept(self):
        answers = {"supprimée": lambda t: {x: (x, {"missing": True}) for x in t}, "sans texte": lambda t: {}}
        for name, answer in answers.items():
            with self.subTest(name), tempfile.TemporaryDirectory() as d:
                s = Sources(Path(d), max_age=7)
                s.save_page("A", {"title": "A", "page": "A", "revision": 5, "checked": "2020-01-01", "text": "ancien"})
                s._wiki_query = lambda titles, params: ({t: (t, {"lastrevid": 6}) for t in titles}
                                                        if params["prop"] == "info" else answer(titles))
                with self.assertRaises(SourceError):
                    s.wiki(["A"])
                self.assertEqual(s._page("A")["text"], "ancien")

    def test_dates(self):
        with tempfile.TemporaryDirectory() as d:
            s = Sources(Path(d))
            for url, day in (("a/1", "2026-01-02"), ("a/2", "2026-01-01"), ("b", "2025-01-01")):
                s._path("", url).write_text(json.dumps({"url": url, "fetched": day, "data": {}}))
                s.get(url)
            self.assertEqual(s.oldest("a/"), "2026-01-01")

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

    def test_story_unlocks(self):
        """Une étape ouvre la suivante : identique à ce qui a été écrit à la main."""
        made = {i: a for d in self.out.files.values() for i, a in d["actions"].items()}
        opened = lambda a: [u["unlock"] for u in a.get("unlocks", [])]
        for generated, manual in (("gen-5834", "oots-story-rata-novus"), ("gen-5732", "oots-story-shadows-deeds"),
                                  ("gen-5771", "oots-story-confessors-stronghold"), ("gen-5882", "sii-story-voice")):
            self.assertEqual(opened(made[generated]), opened(self.manual["actions"][manual]))

    def test_deterministic(self):
        again = Generator(Sources(CACHE, offline=True), CONFIG, {**self.manual, "objectives": {}, "actions": {}}).run()
        self.assertEqual(cli.dump(again.files), cli.dump(self.out.files))
        self.assertEqual(again.texts, self.out.texts)


class Check(unittest.TestCase):
    def setUp(self):
        self.api = {1: {"name": "A", "tiers": [{"count": 2}]}}
        self.pack = {"pack": {"languages": ["fr"]}, "validations": {"v": {}}, "sources": {"s": {}}, "unlocks": {}, "events": {},
                     "locations": {"l": {"waypoints": [9]}},
                     "objectives": {"ach-1": {"api": 1, "name": "A", "tiers": [2], "validation": "v"}},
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
            "validations/x inconnu": lambda p: p["objectives"]["ach-1"].update(validation="x"),
            "étape d'histoire 7": lambda p: p["actions"]["a"].update(quest=7),
            "unlocks/g inconnu": lambda p: p["unlocks"].update(x={"group": "g"}),
            "unlocks/u inconnu": lambda p: p["actions"]["a"].update(unlocks=[{"unlock": "u", "sources": ["s"]}]),
            "déblocage sans source": lambda p: p["actions"]["a"].update(unlocks=[{"unlock": "u"}]),
            "cycle de prérequis": lambda p: p["actions"]["a"].update(conditions={"all": ["objective:ach-1"]}),
            "cycle :": lambda p: p["objectives"]["ach-1"].update(members=["ach-1"], completion="ANY"),
        }
        for text, edit in cases.items():
            with self.subTest(text):
                p = copy.deepcopy(self.pack)
                edit(p)
                self.assertTrue(any(text in e for e in check(p, self.texts, self.api, {9})))


class Catalogue(unittest.TestCase):
    CONFIG = {"dormantGroups": {"old": "x"}, "dormantCategories": {"9": "x"}, "festivals": {"Big Fest": [8]},
              "periods": {"Daily": {"name": "DAILY", "reset": {"period": "DAY", "at": "00:00"}}, "Monthly": {"name": "MONTHLY"}}}

    @staticmethod
    def record(i, **over):
        name = {"fr": f"S{i}", "en": f"A{i}"}
        return {"id": i, "name": name, "flags": [], "tiers": [{"count": 1}], "category": 1, "group": "g", **over}

    def make(self, *records):
        waypoint = {"name": "W", "coord": [1, 2], "chat_link": "[&x]"}
        return catalogue.assemble(list(records), self.CONFIG, {l: {7: (5, waypoint)} for l in ("fr", "en")}, {l: {5: "Carte"} for l in ("fr", "en")})

    def test_simple(self):
        pack, texts = self.make(self.record(1, requirement={"fr": "<c=@x>Tuer  ours</c>", "en": "Kill  bears"}, tiers=[{"count": 3}]), {**self.record(2), "category": 1})
        self.assertFalse(pack["actions"]["cat-1"]["guide"])
        self.assertEqual(texts["fr"]["objectives.ach-1.requirement"], "Tuer 3 ours")
        self.assertNotIn("objectives.ach-2.requirement", texts["fr"])

    def test_without_category_is_kept_dormant(self):  # D80
        hidden = self.record(1)
        del hidden["category"]
        o = self.make(hidden)[0]["objectives"]["ach-1"]
        self.assertTrue(o["dormant"])
        self.assertNotIn("category", o)

    def test_dormant_and_periodic(self):  # D81
        pack, _ = self.make(self.record(1, group="old"), self.record(2, category=9), self.record(3, flags=["Daily"]), self.record(4),
                            self.record(5, flags=["Monthly"]), self.record(6, flags=["Daily"], category=8))
        self.assertEqual([i for i, o in pack["objectives"].items() if o.get("dormant")], ["ach-1", "ach-2", "ach-3", "ach-5", "ach-6"])
        self.assertEqual(set(pack["actions"]), {"cat-1", "cat-2", "cat-3", "cat-4", "cat-6"})
        o = pack["objectives"]
        self.assertEqual((o["ach-3"]["period"], o["ach-3"]["reset"]), ("DAILY", {"period": "DAY", "at": "00:00"}))
        self.assertEqual((o["ach-5"]["period"], "reset" in o["ach-5"]), ("MONTHLY", False))
        self.assertEqual(o["ach-6"]["festival"], "big-fest")

    def test_located_elements(self):
        def element(n, match):
            return {"index": n, "text": {"fr": f"e{n}", "en": f"e{n}"}, "wiki": {"match": match, "waypoints": [{"name": "W", "id": 7}]}}
        pack, texts = self.make(self.record(1, elements=[element(0, "name"), element(1, "position"), {"index": 2}]))
        indexes = lambda a: [c["element"]["index"] for c in pack["actions"][a]["contributes"]]
        self.assertEqual((indexes("cat-1-5"), indexes("cat-1")), ([0], [1, 2]))
        self.assertEqual(pack["locations"]["cat-1-5"], {"kind": "ZONE", "map": 5, "waypoints": [7]})
        self.assertEqual(texts["fr"]["elements.ach-1.0.title"], "e0")

    def test_members(self):
        pack, _ = self.make(self.record(1, wiki={"members": [2, 3, 99]}), self.record(2), self.record(3, wiki={"members": [1]}),
                            self.record(4, wiki={"members": [2]}, tiers=[{"count": 2}]))
        self.assertEqual(pack["objectives"]["ach-1"]["members"], ["ach-2", "ach-3"])
        for i in (3, 4):  # cycle ; palier plus grand que la composition
            self.assertNotIn("members", pack["objectives"][f"ach-{i}"])
            self.assertIn(f"cat-{i}", pack["actions"])
        self.assertNotIn("cat-1", pack["actions"])

    def test_prerequisite(self):
        pack, _ = self.make(self.record(1), self.record(2, prerequisites=[1, 99]))
        self.assertEqual(pack["actions"]["cat-2"]["conditions"], {"all": ["objective:ach-1"]})

    def test_values(self):
        pack, _ = self.make(self.record(1, tiers=[{"count": 1, "points": 2}, {"count": 5, "points": 3}],
                                        rewards=[{"type": "Coins", "count": 100}, {"type": "Item", "id": 7, "count": 3}, {"type": "Item", "id": 8, "count": 1}, {"type": "Mastery", "id": 7}]),
                            self.record(2))
        catalogue.coins(pack, {7: 101}, 15, {8: 40, 7: 999})
        self.assertEqual(pack["objectives"]["ach-1"]["values"], {"points": [2, 3], "coins": [0, 397]})
        self.assertEqual(pack["objectives"]["ach-1"]["estimated"], {"coins": 40, "items": [8]})  # D82 : le coffre 8 est estimé, l'objet 7 a un prix
        self.assertNotIn("values", pack["objectives"]["ach-2"])

    def test_market(self):
        class Fake:
            def api(self, path): return [1, 2, 3]
            def api_ids(self, path, ids): return {i: {"buys": {"unit_price": 10 * (i - 1)}} for i in ids}
        flags = {1: [], 2: [], 3: ["AccountBound"], 4: []}  # 1 : sans offre ; 4 : hors hôtel des ventes
        self.assertEqual(catalogue.market(Fake(), {i: {"flags": f} for i, f in flags.items()}), {2: 10})


class WikiOnly(unittest.TestCase):  # D80
    def test_tiers(self):
        self.assertEqual(wiki_tiers("10;5\n1,000;5"), [{"count": 10, "points": 5}, {"count": 1000, "points": 5}])
        self.assertEqual(wiki_tiers("Boss Defeated; 0"), [{"count": 1, "points": 0}])
        self.assertEqual(wiki_tiers("; 0"), [])

    def test_record(self):
        r = wiki_record(9044, {"name": "A Hunt", "description": "Defeat [[Beast|beasts]].<br>Now.", "tiers": "Defeated 3 Giant Beasts; 4"}, {"id": 5}, None)
        self.assertEqual(r, {"id": 9044, "source": "wiki", "name": {"fr": "", "en": "A Hunt"}, "flags": [], "tiers": [{"count": 3, "points": 4}],
                             "requirement": {"fr": "", "en": "Defeat beasts. Now."}, "category": 5})
        self.assertIsNone(wiki_record(1, {"name": "Coming Soon", "tiers": "; 0"}, None, None))


class Festivals(unittest.TestCase):  # D83
    def test_windows_and_names(self):
        class Fake:
            def wiki(self, titles):
                return {"Big Fest": "== Releases ==\n* [[Big Fest 2026]] <small>(2026-12-08 — 2027-01-05)</small>\n* <small>(2025-12-09 — 2026-01-06)</small>\n[[fr:Grande fête]]"}
        texts = {"fr": {}, "en": {}}
        out = catalogue.festivals(Fake(), {"festivals": {"Big Fest": [8], "Other": [9]}}, texts)
        self.assertEqual(out, {"big-fest": {"windows": [("2025-12-09", "2026-01-06"), ("2026-12-08", "2027-01-05")]}, "other": {"windows": []}})
        self.assertEqual((texts["fr"]["festivals.big-fest.title"], texts["fr"]["festivals.other.title"]), ("Grande fête", "Other"))


class ChestContents(unittest.TestCase):  # D82
    PAGE = """== Contents ==
* {{contains|Scrap|chance=Guaranteed}}
* {{contains|Cape|chance=guaranteed}} <small>(if bought)</small>
* {{coin|148}} - {{coin|224}}
* 3 random drops:
** {{contains|Ore A|qty=2-3}}
** {{contains|Ore B|qty=3}}
* Chance additionally for the following:
** {{contains|Jade}}
* Two random items:
** {{contains|X}}
** {{contains|Y|chance=rare}}

== Acquisition ==
* {{contains|Elsewhere|chance=guaranteed}}
"""

    def test_parse(self):
        c = wiki_contents.parse(self.PAGE)
        self.assertEqual(c.coins, 186)
        self.assertEqual(c.items, {"Scrap": 1, "Ore A": 3.75, "Ore B": 4.5})

    def test_quantities(self):
        self.assertEqual([wiki_contents.mean_qty(x) for x in ("3", "2-3", "1, 50", "1,000", "beaucoup")], [3, 2.5, 25.5, 1000, None])


class EventNames(unittest.TestCase):
    PAGES = {
        "End (map)": "{{Event infobox\n| id = 11111111-1111-1111-1111-111111111111\n| previous = Middle\n| meta event = [[Meta (meta event)]]\n}}",
        "Middle": "{{Event infobox\n| previous = Left; Right\n}}\n[[fr:Milieu (carte)]]",
        "Left": "", "Right": "{{Event infobox\n| previous = Start\n}}", "Meta (meta event)": "",
    }

    def test_names_and_chain(self):
        e = events.Events.__new__(events.Events)
        e.langs = ("fr", "en")
        e.names = {"fr": {"11111111-1111-1111-1111-111111111111": "Fin.", "2": "Gauche"}, "en": {"11111111-1111-1111-1111-111111111111": "End.", "2": "Left."}}
        e.by_name = {"End": {"11111111-1111-1111-1111-111111111111"}, "Left": {"2"}}
        pages = self.PAGES

        class Pages:
            load = staticmethod(lambda titles: None)
            text = staticmethod(lambda t: pages.get(t, ""))
            box = staticmethod(lambda t, kind: wikitext.infobox(pages.get(t, ""), kind))
        e.pages = Pages()
        self.assertEqual(e.texts("x", "End (map)")["fr"], {
            "events.x.title": "Fin.", "events.x.before.0": "Gauche / Right (nom anglais)", "events.x.before.1": "Milieu", "events.x.meta": "Meta (nom anglais)"})
        self.assertEqual(e.texts("x", "End (map)")["en"]["events.x.before.1"], "Middle")


class Vault(unittest.TestCase):  # chambre forte du sorcier
    def test_assemble(self):
        icon = lambda n: f"https://render.guildwars2.com/file/ABC/{n}.png"
        season = {"title": "Saison", "start": "2025-01-01T00:00:00Z", "end": "2026-01-01T00:00:00Z", "listings": [1, 2]}
        objectives = {l: [{"id": 4, "title": f"<c>Faire</c> {l}", "track": "PvE", "acclaim": 10}] for l in ("fr", "en")}
        listings = [{"id": 1, "item_id": 7, "item_count": 2, "type": "Normal", "cost": 30},
                    {"id": 2, "item_id": 8, "item_count": 1, "type": "Legacy", "cost": 5},
                    {"id": 3, "item_id": 9, "item_count": 1, "type": "Normal", "cost": 5}]
        items = {l: {7: {"name": f"Objet {l}", "icon": icon(1)}} for l in ("fr", "en")}
        currency = {l: {"id": 63, "name": f"Acclamation {l}", "icon": icon(2)} for l in ("fr", "en")}
        resets = {"daily": {"period": "DAY", "at": "00:00"}}
        data, texts = vault.assemble(season, objectives, listings, items, currency, resets)
        self.assertEqual(data["objectives"], {"wv-4": {"api": 4, "track": "PvE", "acclaim": 10}})
        self.assertEqual(sorted(data["listings"]), ["1", "2"])  # 3 : hors saison
        self.assertEqual(data["items"], {"7": {"icon": "ABC/1"}})  # 8 : absent de l'API, sans nom ni icône
        self.assertEqual(data["currency"], {"id": 63, "icon": "ABC/2"})
        self.assertEqual(data["resets"], resets)
        self.assertEqual(texts["fr"]["objectives.wv-4.title"], "Faire fr")
        self.assertEqual(texts["en"]["items.7.title"], "Objet en")
        self.assertNotIn("items.8.title", texts["fr"])


    def test_matches(self):
        config = json.loads((Path(__file__).parents[1] / "config/vault-matches.json").read_text(encoding="utf-8"))
        maps = [{"id": 1, "type": "Public", "name": "The Desolation", "region_name": "Crystal Desert"},
                {"id": 2, "type": "Public", "name": "Caledon Forest", "region_name": "Tarnished Coast"},
                {"id": 3, "type": "Instance", "name": "Hors carte", "region_name": "Crystal Desert"}]
        places = vault.places_of(maps)
        self.assertEqual(places["Crystal Desert"], [1])  # 3 : instance
        objective = lambda i, title, track="PvE": {"id": i, "title": title, "track": track}
        found, left = vault.matches([
            objective(1, "Log In"),
            objective(2, "Defeat 10 Enemies in the Crystal Desert"),
            objective(3, "Complete 5 Bounty Missions in the Desolation or Group Events"),
            objective(4, "Defeat the Shatterer World Boss or Complete Events in Caledon Forest"),
            objective(5, "Defeat Void Enemies or Sons of Svanir"),
            objective(6, "Defeat 10 Enemies in Atlantis"),
            objective(7, "Craft 10 Items"),
            objective(8, "Log In", "PvP"),
        ], config, places)
        self.assertEqual(found["wv-1"], [{}])
        self.assertEqual(found["wv-2"], [{"traits": ["KILL"], "maps": [1]}])
        self.assertEqual(found["wv-3"], [{"traits": ["BOUNTY"], "maps": [1]}, {"traits": ["GROUP_EVENTS"]}])  # « the » : The Desolation
        self.assertEqual(found["wv-4"], [{"kinds": ["WORLD_BOSS"], "whole": True, "target": "Shatterer"}, {"traits": ["EVENTS"], "maps": [2]}])
        self.assertEqual(found["wv-5"], [{"traits": ["KILL"], "enemies": ["Void"]}, {"traits": ["KILL"], "enemies": ["Sons of Svanir"]}])
        self.assertEqual(left, {"wv-6": "lieu inconnu : Atlantis", "wv-7": "aucune règle"})  # 8 : hors PvE
        self.assertEqual(vault.types_of(config)["EVENT"], ["EVENTS"])
        with self.assertRaises(vault.MatchError):
            vault.types_of({**config, "actionTypes": {"EVENT": ["DANCE"]}})

    def test_modes(self):
        config = {"modes": {"fractals": {"groups": {"G": "Fractals"}, "categories": {"88": "Daily Fractals"}}}}
        categories = {"30": {"group": "G"}, "88": {"group": "D"}, "5": {"group": "X"}}
        self.assertEqual(catalogue.modes_of(config, categories), {"fractals": [30, 88]})
        with self.assertRaises(ValueError):
            catalogue.modes_of(config, {"30": {"group": "G"}})

    def test_aliases(self):
        config = {"aliases": {"Maguuma Jungle": {"wiki": "Maguuma Jungle", "maps": ["Caledon Forest"]}}}
        places = {"Caledon Forest": [2]}
        self.assertEqual(vault.aliases_of(config, places, {"Maguuma Jungle": "* [[Caledon Forest]] (1-15)"}), {"Maguuma Jungle": [2]})
        with self.assertRaises(vault.MatchError):
            vault.aliases_of(config, places, {"Maguuma Jungle": "* [[Metrica Province]]"})  # plus listée : rien n'est publié
        with self.assertRaises(vault.MatchError):
            vault.aliases_of(config, {}, {"Maguuma Jungle": "* [[Caledon Forest]]"})


class Compile(unittest.TestCase):
    def setUp(self):
        self.pack = {"format": 1, "pack": {"languages": ["fr"], "defaultLanguage": "fr"},
                     "locations": {"l": {"map": 5, "waypoints": [9]}}, "objectives": {"ach-1": {"api": 1}}}
        self.api = {"fr": {1: {"name": "Succès"}}}
        self.maps = {"fr": {5: {"name": "Carte", "points_of_interest": {
            "9": {"id": 9, "type": "waypoint", "name": "Point", "coord": [1, 2], "chat_link": "[&x]"},
            "8": {"id": 8, "type": "waypoint", "name": "Inutile", "coord": [1, 2], "chat_link": "[&y]"}}}}}

    def test_names(self):
        out = packer.assemble(self.pack, {"fr": {"a": "b"}}, self.api, self.maps)
        self.assertEqual(out["texts"]["fr"], {"a": "b", "objectives.ach-1.title": "Succès", "maps.5.title": "Carte", "waypoints.9.title": "Point"})
        self.assertEqual(out["waypoints"], {"9": {"map": 5, "coord": [1, 2], "code": "[&x]"}})

    def test_missing_name(self):
        self.api["fr"][1]["name"] = " "
        with self.assertRaises(packer.CompileError):
            packer.assemble(self.pack, {"fr": {}}, self.api, self.maps)

    def test_encode_ignores_key_order(self):
        self.assertEqual(packer.encode({"a": 1, "b": 2}), packer.encode({"b": 2, "a": 1}))

    @unittest.skipUnless(CACHE.exists(), "cache absent")
    def test_real_pack(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertEqual(packer.main(["--offline", "--out", folder]), 0)
            first = {p.name: p.read_bytes() for p in Path(folder).rglob("*.json")}
            self.assertEqual(packer.main(["--offline", "--out", folder]), 0)
            self.assertEqual(first, {p.name: p.read_bytes() for p in Path(folder).rglob("*.json")})
            manifest = json.loads(first["manifest.json"])
            self.assertRegex(manifest["updated"], r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$")
            for e in manifest["packs"]:
                self.assertEqual(hashlib.sha256(first[f"{e['id']}.json"]).hexdigest(), e["sha256"])

    @unittest.skipUnless(CACHE.exists(), "cache absent")
    def test_error_writes_nothing(self):
        with tempfile.TemporaryDirectory() as folder, mock.patch.object(packer, "check", return_value=["erreur"]):
            self.assertEqual(packer.main(["--offline", "--out", folder]), 1)
            self.assertEqual(list(Path(folder).iterdir()), [])


if __name__ == "__main__":
    unittest.main()


class Activities(unittest.TestCase):
    config = {"kinds": {"wb": "WORLD_BOSS"}, "defaultKind": "META_EVENT", "traits": {"META_EVENT": ["EVENTS"], "WORLD_BOSS": ["EVENTS"]},
              "skipEntries": {"dn": "jour et nuit"}, "skipNames": {"Preparations": "préparation"}, "skipLinks": {"A Moment's Rest": "pause"}}
    timers = {"events": {
        "dn": {"name": "Day and night", "segments": {"0": {"name": "Day"}}, "sequences": {"partial": [], "pattern": [{"r": 0, "d": 120}]}},
        "ab": {"name": "Auric Basin", "segments": {
            "0": {"name": "Pylons", "link": "Defending Tarir", "chatlink": "[&A]"},
            "1": {"name": "Challenges", "link": "Battle in Tarir", "chatlink": "[&B]"},
            "2": {"name": "Octovine", "link": "Battle in Tarir"},
            "3": {"name": "Reset", "link": "A Moment's Rest"},
            "4": {"name": "Preparations"}},
            "sequences": {"partial": [], "pattern": [{"r": 0, "d": 75}, {"r": 1, "d": 15}, {"r": 2, "d": 20}, {"r": 3, "d": 10}]}},
        "wb": {"name": "World bosses", "segments": {"1": {"name": "The Shatterer", "link": "Slay the Shatterer", "chatlink": "[&C]"},
                                                    "2": {"name": "Ghost", "link": "Nowhere"}},
               "sequences": {"partial": [], "pattern": [{"r": 1, "d": 15}, {"r": 2, "d": 15}]}},
    }}

    def test_assemble(self):
        acts, titles, left = activities.assemble(self.timers, {"[&A]": 1043, "[&B]": 1043, "[&C]": 20}, {"Auric Basin": 1043}, self.config)
        self.assertEqual(sorted(acts), ["act-battle-in-tarir", "act-defending-tarir", "act-the-shatterer"])
        tarir = acts["act-battle-in-tarir"]
        self.assertEqual((tarir["map"], tarir["kind"], tarir["traits"]), (1043, "META_EVENT", ["EVENTS"]))
        self.assertNotIn("waypoint", tarir)  # code illisible : pas de point de passage
        self.assertEqual(activities.waypoint_id("[&BN0HAAA=]"), 2013)
        self.assertIsNone(activities.waypoint_id("[&AgH1WQAA]"))  # pas un point d'intérêt
        self.assertEqual(tarir["cycle"]["pattern"], [{"open": False, "minutes": 75}, {"open": True, "minutes": 35}, {"open": False, "minutes": 10}])
        self.assertEqual(titles["activities.act-the-shatterer.title"], "The Shatterer")  # world boss : nom du boss
        self.assertEqual(left, {"wb/Nowhere": "carte inconnue"})  # rien n'est deviné (I4)

    def test_guaranteed(self):
        row = lambda item, chance="Guaranteed", notes=(), qty=("1",), avail=("Current",): {
            "item": [item], "chance": [chance], "notes": list(notes), "qty": list(qty), "availability": list(avail)}
        rows = [row("Chest", notes=["Once per day per account"]), row("Bag", qty=["1-5"]), row("Bag", qty=["1-5"]),  # doublon
                row("Box", notes=["Event failure"]), row("Rare", chance="Chance"), row("Old", avail=["Historical"])]
        found, left = activities.guaranteed(rows, {"once per day per account": "DAY"})
        self.assertEqual(found, [{"name": "Chest", "qty": "1", "limit": "DAY"}, {"name": "Bag", "qty": "1-5"}])
        self.assertEqual(left, ["Box (Event failure)"])  # condition : écartée, à relire

    def test_fractals(self):
        # Modèle fictif : deux fractales qui couvrent à elles deux les échelles 1 à 100.
        low, high = ", ".join(map(str, range(1, 51))), ", ".join(map(str, range(51, 101)))
        text = "{{#switch: {{{1}}}\n  | Nightmare = " + low + "\n  | Captain Mai Trin Boss= " + high + "\n  | #default = x\n}}"
        scales = activities.fractal_scales(text)
        self.assertEqual(scales["Captain Mai Trin Boss"][0], 51)
        with self.assertRaises(ValueError):  # échelle manquante : le modèle a changé de forme
            activities.fractal_scales(text.replace(", 100", ""))
        config = {"traits": {"FRACTAL": []}, "fractals": {"byName": r"Daily Tier \d (.+)", "byScale": r"Daily Recommended Fractal—Scale (\d+)"}}
        titles = {"ach-1": "Daily Tier 4 Nightmare", "ach-2": "Daily Recommended Fractal—Scale 60", "ach-3": "Daily Tier 1 Unknown"}
        actions = {"cat-1": {"contributes": [{"objective": "ach-1"}]}, "cat-2": {"contributes": [{"objective": "ach-2"}]},
                   "cat-3": {"contributes": [{"objective": "ach-3"}]}}
        acts, designated = activities.fractal_activities(scales, 50, titles, actions, config)
        self.assertEqual(acts["act-fractal-nightmare"]["actions"], ["cat-1"])
        self.assertEqual(acts["act-fractal-captain-mai-trin-boss"]["actions"], ["cat-2"])  # par l'échelle
        self.assertNotIn("cycle", acts["act-fractal-nightmare"])  # sans horaire
        self.assertEqual((acts["act-fractal-nightmare"]["map"], acts["act-fractal-nightmare"]["wiki"]), (50, "Nightmare Fractal"))
        self.assertEqual(designated["act-fractal-nightmare"], ["ach-1"])
        # Nom français : lien de la page anglaise, sinon lien inverse, sans précision entre parenthèses ; sinon rien.
        self.assertEqual(activities.french_title("x [[fr:Chaos (fractale)]]", {}, "Chaos Fractal"), "Chaos")
        self.assertEqual(activities.french_title("x", {"Kinfall Fractal": "Fractale du deuil du foyer"}, "Kinfall Fractal"), "Fractale du deuil du foyer")
        self.assertIsNone(activities.french_title(None, {}, "Solitary Throne Fractal"))

    def test_timed_french(self):
        acts = {"a": {"kind": "WORLD_BOSS", "wiki": "Slay the Shatterer", "cycle": {}},
                "b": {"kind": "META_EVENT", "wiki": "Forged with Fire", "cycle": {}},
                "c": {"kind": "META_EVENT", "wiki": "Depths of Cruelty", "cycle": {}},
                "f": {"kind": "FRACTAL", "wiki": "Chaos Fractal"}}
        tried = activities.timed_pages(acts, {"a": "The Shatterer", "b": "Forged with Fire", "c": "Depths of Cruelty"})
        self.assertEqual(tried, {"a": ["The Shatterer", "Slay the Shatterer"], "b": ["Forged with Fire"], "c": ["Depths of Cruelty"]})
        pages = {"The Shatterer": "x [[fr:Le Destructeur]]", "Slay the Shatterer": "[[fr:Tuez le Destructeur]]"}
        self.assertEqual(activities.timed_french(tried, pages, {"Forged with Fire": "Forgé par le feu"}),
                         {"a": "Le Destructeur", "b": "Forgé par le feu"})

    def test_event_counts(self):
        # Q52, D101 : page finale d'un world boss → son méta-événement ; méta-événement imbriqué ; événement isolé : 1.
        meta_of = {"Kill boss": ["Battle"], "Concert": ["Concert"]}
        members = {"Battle": ["Kill boss", "Defend lab", "Stop golem"], "Concert": ["Concert", "Cheer!", "Salute!", "Finale"],
                   "Tarir": ["Muster", "Tarir (meta event)", "Trial"], "Tarir (meta event)": ["Octovine A", "Octovine B"], "Trial": ["Kick"]}
        self.assertEqual(activities.event_counts(["Kill boss", "Concert", "Tarir", "Golem"], meta_of, members),
                         {"Kill boss": 3, "Concert": 3, "Tarir": 4, "Golem": 1})

    def test_targets(self):
        acts = {"a": {"kind": "WORLD_BOSS", "names": ["Golem Mark II"]}, "b": {"kind": "WORLD_BOSS", "names": ["The Shatterer"]},
                "c": {"kind": "CONVERGENCE", "names": ["Outer Nayos"]}}
        self.assertEqual(activities.targets(acts, ["WORLD_BOSS"], "Inquest Golem Mark II"), ["a"])
        self.assertEqual(activities.targets(acts, ["WORLD_BOSS"], "Shatterer"), ["b"])
        self.assertEqual(activities.targets(acts, ["CONVERGENCE", "FRACTAL"], None), ["c"])
        self.assertEqual(vault.with_activities({"kinds": ["JUMPING_PUZZLE"], "target": "X"}, acts), {"kinds": ["JUMPING_PUZZLE"], "target": "X"})

