-- The owner decided it on 30 December 2026: what comes in by his class is used at once (docs/roxi/SCHOOL.md). What was waiting goes in with it;
-- what whoever read it advised not to publish stays where it is.
UPDATE "roxi_lessons" SET "state" = 'on', "published_at" = now(), "changed_at" = now() WHERE "kind" <> 'ability' AND "state" IN ('ready', 'look') AND NOT ('held' = ANY("look"));
