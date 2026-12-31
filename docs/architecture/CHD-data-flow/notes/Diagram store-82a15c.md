The diagram that is open in an editor window, held in memory: everything a save writes into its file, and the steps that undo and redo go through.

- Each [editor](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3) window has its own. Compare and the icon pack manager have none.
- A change to what the diagram says is a step. A change to how you look at it is not.
- 100 steps by default, set in [Preferences](#entity-bc59114f-564a-459f-8668-7f7d1e363600).
- A version locked in the History panel is a copy kept here, however many steps follow.
- Neither steps nor locked versions are written to disk. They are gone when the window closes or another diagram is opened.
