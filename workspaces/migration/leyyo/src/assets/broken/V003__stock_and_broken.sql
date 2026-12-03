-- A step that fails halfway: its first statement is fine, its second names no table.
ALTER TABLE bikes ADD COLUMN stock integer NOT NULL DEFAULT 0;
ALTER TABLE bikes_missing ADD COLUMN stock integer;
