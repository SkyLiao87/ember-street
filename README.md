# Ember Street · 余烬街

Ember Street is a solo survival game for the web and iPhone. Explore an open city, scavenge and haul supplies by day, and craft upgrades and defend your base across three nights. Four neighboring households search, guard and upgrade their own bases.

English is the default. Open **Settings** from the title or pause menu to switch to **简体中文**. The choice is saved on each device.

## Play in a browser

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000). To make a self-contained offline copy, run `python3 build_offline.py ember-street.html` and open that file in a browser.

## Run on the iPhone Simulator

Open [EmberStreet.xcodeproj](mobile/EmberStreet.xcodeproj) in Xcode and run the **EmberStreet** scheme on an iPhone simulator.

Run the game rule checks with `node --test checks/*.test.cjs`.

## Asset credits

Selected furniture and street props were rendered from Sandro Maglione's [Inkline Town](https://github.com/SandroMaglione/inkline-town) models. See the [Apache 2.0 license](assets/LICENSE-Inkline-Town.txt) and [notice](assets/NOTICE-Inkline-Town.txt). Night-watch Foley uses CC0 sounds by rubberduck and qubodup.
