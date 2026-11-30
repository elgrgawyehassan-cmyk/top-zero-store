-- STAGED, NOT APPLIED: remove the "رجالي" level. Its sub-categories become top-level, the root is hidden (not deleted).
update categories set parent_id = null where parent_id = (select id from categories where slug = 'men');
update categories set active = false where slug = 'men';
