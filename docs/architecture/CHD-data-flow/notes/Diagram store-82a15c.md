The diagram that is open in an editor window, held in memory: everything a save writes into its file, and the steps that undo and redo go through.

- Each [editor](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3) window has its own. Compare and the icon pack manager have none.
- A change to what the diagram says is a step. A change to how you look at it is not.
- It also says whether there is anything unsaved: a write that changes what the file would hold marks it, and a save clears the mark unless something was changed while it ran.
- A sitting at a note, and a note read again after an outside change, are steps too. The note's text is held beside the diagram; its step carries it back and forth.
- 100 steps by default, set in [Preferences](#entity-bc59114f-564a-459f-8668-7f7d1e363600).
- A step pinned in the History panel is not dropped as newer ones come. Pinned steps do not count towards the limit; a change made from an earlier step still removes what was ahead.
- The version the last save wrote, or the file was read as, is marked in the History panel.
- The diagram can be compared with a step in the [compare window](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3): the store hands over that version, with what was done to note text since.
- Neither the steps nor their pins are written to disk. They are gone when the window closes or another diagram is opened.
