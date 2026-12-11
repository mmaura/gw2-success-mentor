import { mount } from "svelte";
import Root from "./ui/Root.svelte";
import "./ui/style.css";

mount(Root, { target: document.getElementById("app")! });
