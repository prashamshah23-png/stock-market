# Hindi text for StockPulse

`public/hi.js` is built from the lists in this folder. Don't edit hi.js by hand.

- `hd_extra.txt`, `hd_srv.txt`, `hi_extra.txt`: one `English|Hindi` pair per line. Easiest place to add or fix a phrase.
- `hd_srvdyn.txt`, `hi_dyn.txt`, `hd_dyn.txt`: lines that start with `re:` are patterns for text with live values (`{1}`, `{2}` are those values).
- `hi_*.txt`, `hd_0-3.txt`: numbered translations that line up with the `.json` files here. Don't regenerate the `.json` files or the numbers stop matching.
- `gen_hd_srv.py` and `gen_hd_dyn.py` write `hd_srv.txt`/`hd_srvdyn.txt` and `hd_dyn.txt`; edit those scripts instead of the files they write.

Rebuild: `python tools/hindi/mkhi.py`, then bump `hi.js?v=` in `public/i18n.js`.
