# Changelog

Newest first. "Run SQL" means paste the file into the Supabase SQL Editor and run it once.

## Update 24 – school name, fixed subject list, simplification plan
- Added: `supabase/migrations/019_remove_unused_subjects.sql`
- Edited: `src/pages/structure/SubjectsPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `src/public/texts.js`, `index.html`, `public.html`, `package.json`, `README.md`, `tests/pin.test.js`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `019_remove_unused_subjects.sql` (once, after 018).
- What changed:
  - **School name:** "Haile Mariam Mamo" is now **"Hailemariam Mamo"** (one word, small m) in English, and "ሀይለማርያም ማሞ" in Amharic, everywhere in the app, the public site, the page titles, the README, the blueprint and a test. The old comment in `001_core_schema.sql` was not edited (a SQL file that has been run is never edited; it is only a comment).
  - **Subjects:** the *Add subject* form, the *Active* column and the *Not active* label are gone. Only active subjects are listed. The per-year ticks and periods per week stay. Business (BUS) and Technical Drawing (TD) are deleted by update 019 (kept, switched off, only if a record still uses them).
  - **Kehulum check** of the subject lists is recorded in blueprint 4.5. **New blueprint section 12:** a plan to make the system easier to understand (parts A to G); no code yet.
- After running: open Structure > Subjects (no add form, no Active column, no Business or Technical Drawing); open the public site and check the school name in both languages.
- Tested: the app builds; `npm test` passes (132 tests). The SQL file was not run (no PostgreSQL in this session).
- Note: this is a screen-level lock. Someone with direct access to the Supabase tables can still add or switch subjects.

## Update 23 – Registration by student type: the screens (4.3.1, updates 1 to 3)
- Added: `src/pages/students/StudentTypePicker.jsx`, `src/pages/students/ReturningPanel.jsx`, `tests/studentKind.test.js`
- Edited: `src/pages/students/RegisterPage.jsx`, `src/pages/students/StudentParts.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `018_registration_by_type.sql` if it has not been run yet (it was added to the repository before these screens, without a changelog entry). No new SQL file.
- What changed:
  - Registration starts with **"Where does this student come from?"**. The answer decides what is asked.
  - **Returning students** are found by name, student ID or a guardian's phone; last year's average, completeness and year-end decision are read from the system; the enrollment is suggested and a different choice needs a written reason (`enrollments.entry_note`); a student already enrolled for the year is not enrolled twice; Grade 11 ranks the CTE tracks (the system average is the ranking mark), Grade 12 keeps the track.
  - **Previous school and certificate** are asked only for a student from another school; a student from this school has none stored.
  - **The average is typed once** and is also the CTE entry score: the separate entry score box is removed. A student registered straight into Grade 12 ranks the four tracks.
  - The duplicate warning offers "Use the existing student".
- After running: Students > Register student: try each of the three types, in English and Amharic, on a phone and a computer. For a returning student, use one who has marks and a saved promotion decision, and one with incomplete marks.
- Tested: the app builds; `npm test` passes (132 tests, 10 new). **Not tried in a real browser, and the SQL tests were not run** (no PostgreSQL in this session): run `bash tests/sql/run.sh` before using update 018 on Supabase.
- Assumptions to confirm: the seven points in blueprint 4.3.1 (the build follows them), the Amharic wording, and that a returning Grade 11 repeater chooses CTE tracks again.

## Blueprint – registration by student type (plan, no code)
- Edited: `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Run SQL: none. No code is changed.
- What changed: new section **4.3.1** describes how registration will ask where the student comes from, and the three updates in the owner's order: (1) a returning student is found in the database and last year's result (average, whether complete, year-end decision) is read from the system; (2) the previous school and certificate are asked only for a student who comes from another school; (3) the average typed once for a student with no marks in the database is also the CTE entry score. Section 4.3 and 4.12 point to it, the roadmap has a new row **2a** before CTE part 2, and section 8 has the seven points to confirm.

## Update 22 – designer full screen, second pass
- Edited: `src/styles.css`, `tests/uiFixes.test.js`
- Run SQL: none.
- What changed: the school top bar and footer are hidden in full screen (the page's fade-in animation had kept the full-screen box inside the page area), the page title and tabs are hidden too, and the designer bar is smaller so more room is left for the form.

## Update 21 – form designer: full-screen mode
- Edited: `src/pages/reports/TemplateDesignerPage.jsx`, `src/styles.css`, `src/i18n/en.js`, `src/i18n/am.js`, `tests/uiFixes.test.js`
- Delete: nothing. Run SQL: none.
- What changed:
  - **Full screen button** in the designer bar. The designer then covers the whole window: no top bar, menu, breadcrumb, tabs or footer. The form is fitted to the screen height, each panel scrolls by itself, and the page does not scroll. Esc (with nothing selected) or the same button leaves it. The choice is remembered on this computer. The % button fits the form again.
  - **Tool buttons** (Select, Column) no longer break into letters.
- After running: Reports > School forms > open a form > Full screen.

## Update 19 – subject codes, filter menu, remove from section, date fixes
- Added: `src/components/FilterMenu.jsx`
- Edited: `src/styles.css`, `src/pages/reports/RosterPage.jsx`, `src/pages/marks/ResultsPage.jsx`, `src/pages/students/AllocationPage.jsx`, `src/pages/students/StudentListPage.jsx`, `src/pages/staff/StaffListPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `tests/uiFixes.test.js`
- Delete: nothing
- Run SQL: none.
- What changed:
  - **Section roster and Marks > Results:** subject columns are headed by the subject code (AMH, BIO, MATH ...), so the table fits without sideways scrolling. Hover a code for the full name; the roster lists the codes under the table.
  - **Day box:** it showed "Da" cut off. The day column is wider now.
  - **Add button (Calendar > Mark days):** it now lines up with its own input row, so an error message under the date no longer pushes it away.
  - **Allocation board:** every student in a section has a round x button on the right that removes the student from that section in one click (the student goes to Not placed; nothing is saved until Approve and save). Drag and Move to still work.
  - **Filters:** Students and Staff lists show a Filters button with a funnel icon and a number of filters in use. It opens a panel with the filters and a Clear filters button. The search box stays visible.
- After running: open Students and Staff and press Filters; open Students > Allocation and press the x on a student; open Reports > Section roster.

## Update 18 – UI fixes: collapsing sidebar, CTE choice, Save button, date fields
- Added: `tests/uiFixes.test.js`
- Edited: `src/styles.css`, `src/components/Shell.jsx`, `src/pages/students/CtePage.jsx`, `src/pages/structure/YearsPage.jsx`, `src/pages/staff/StaffFormPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`
- Delete: nothing
- Run SQL: none.
- What changed:
  - **Sidebar:** it no longer pushes the page. It is a drawer on every screen width, closed at first. The Menu button in the top bar opens it; the rest of the page fades; pressing the faded area, the close button, Escape, or choosing a module collapses it again. The page uses the full width, and the working area is a little wider (84rem).
  - **CTE choices (Students > CTE):** the chosen track turned white on white when the pointer was over it (the hover colour won over the chosen colour). Fixed.
  - **CTE Save button:** it was squeezed so the word broke into letters. The button now keeps its word whole and its column is no longer squeezed.
  - **Date fields in forms (staff form, academic years, calendar):** day, month and year always fit in their column (the month was squeezed to almost nothing), fields start at the top so labels line up, and the year spin arrows are hidden.
  - **Academic years:** a warning (not a block) when the start date is in a different Ethiopian year than the year typed.
  - **Staff form:** a warning when the position says teacher but the staff type is Non-teaching staff.
- After running: open the app, press Menu, pick a module (the menu closes by itself), then try Students > CTE, Staff > Register staff and Structure > Academic years.

## Update 17c – registration: CTE choice made clearer, "Grade 8" result no longer fixed
- Added: `tests/previousResult.test.js`, `src/components/RankPicker.jsx`
- Edited: `src/styles.css`, `src/pages/students/CtePage.jsx`, `src/pages/students/RegisterPage.jsx`, `src/pages/students/StudentParts.jsx`, `src/lib/importer.js`, `src/i18n/en.js`, `src/i18n/am.js`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: none.
- What changed:
  - **The result field in Previous education** is now "Result of the last grade completed (0 to 100)" with a short explanation: Grade 8 national exam for a new Grade 9 student, the last grade's average for a student from another school. Same stored value, so section allocation, import and profile keep working. Allocation texts say "previous result" instead of "Grade 8 result".
  - **Click-to-rank choice (registration and Students > CTE):** the four tracks are shown in a row. The first track clicked is choice 1, the next choice 2, and so on; the number shows on each track. Clicking a chosen track removes it (later ones move up) and "Start again" clears all. This replaces the four drop-down boxes. Saved data is the same.
  - **CTE choice in registration (Grade 11):** the panel is marked required, a track chosen in one box cannot be chosen again in another, the entry score starts from the previous result, and a clear message shows if the tracks cannot be loaded. If the choice could not be saved, the finishing screen says to enter it on Students > CTE.
- After running: register a student, fill step 4 with a previous grade and result, then in step 5 choose Grade 11: the four CTE boxes appear below the section box and the entry score already shows the result from step 4.
- Assumptions to confirm: the new Amharic wording needs a native speaker. A student transferring straight into Grade 12 still cannot choose a track (see blueprint 4.12).

## Update 17b – report card designer: "Draw the subjects table" removed, CTE track row added
- Added: nothing.
- Edited: `src/pages/reports/TemplateDesignerPage.jsx`, `src/lib/reportTemplate.js`, `src/i18n/en.js`, `src/i18n/am.js`, `tests/reportTemplate.test.js`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: none (use this together with update 17; it builds on the same files).
- What changed:
  - **The "Draw the subjects table" tool (button, T key, hint, texts) is gone.** Subjects are placed one at a time from the list; after each one the next subject without a row is ready, so a table is still drawn line by line.
  - **CTE track row (Grades 11 and 12 only).** The subject list ends with **CTE track**: one row for each student's own CTE track, placed like any subject. On a printed card it will show the student's CTE subject result; a student with no CTE seat gets a blank line. A short note under the list explains it. The form check never calls a CTE row "a subject this grade does not have", and tells you when a Grade 11 or 12 form has no CTE row yet.
  - The CTE row prints nothing yet: the CTE mark reaches the report in CTE part 2 (CTE teachers are assigned on the existing Assignments screen, as agreed).
- After running: open Reports > School forms > Designer, choose Grade 11: the left list ends with CTE track and the toolbar has no Table button. Place the CTE track row under the last subject on the form. Rows already placed on existing forms are untouched.
- Tested: `npm test` passes (111 tests: the old table-rectangle test is replaced by a CTE row test: it prints once for a student with a CTE result, prints nothing without one, and is never flagged unknown); the app builds; English and Amharic texts match. **Not tried in a real browser.**
- Decision for you: if you want a second CTE line (for example for the CTE section name), say so.

## Update 17 – CTE, part 1: tracks, sections, choices and the round allocation
- Added: `supabase/migrations/017_step12_cte.sql`, `src/lib/cte.js`, `src/lib/cteData.js`, `src/pages/students/CtePage.jsx`, `src/pages/structure/CteSections.jsx`, `tests/cte.test.js`, `tests/sql/cte.test.sql`
- Edited: `src/App.jsx`, `src/lib/nav.js`, `src/lib/marksData.js` (exports `fetchIn`), `src/pages/students/StudentsLayout.jsx`, `src/pages/students/RegisterPage.jsx`, `src/pages/students/AllocationPage.jsx`, `src/pages/students/ImportPage.jsx`, `src/pages/structure/SectionsPage.jsx`, `src/pages/structure/SubjectsPage.jsx`, `src/pages/staff/AssignmentsPage.jsx`, `src/pages/attendance/AttendanceParts.jsx`, `src/pages/marks/EntryPage.jsx`, `src/pages/marks/ResultsPage.jsx`, `src/pages/reports/ReportsParts.jsx`, `src/pages/reports/TemplateDesignerPage.jsx`, `src/pages/DashboardPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `017_step12_cte.sql` (once, after 001-016).
- What changed (rules agreed with the owner, blueprint 4.12):
  - **CTE is not a stream.** A student stays Natural or Social Science and also learns one of four CTE tracks (Web design and development, Construction and finishing, Accounting, Marketing) in a separate CTE section that teaches only the track subject. The new department **CTE** holds the four subjects. **The Amharic names of the four subjects are a draft: please check them** (Subjects screen).
  - **Structure > Sections > CTE sections:** add sections per track for Grade 11 or 12, with a required capacity. Seats of a track = total capacity of its sections. CTE sections do not appear in roll call, marks, reports, assignments or normal allocation.
  - **Registration:** enrolling into Grade 11 asks for the four tracks in order (compulsory) and an optional entry score (for a student with no marks in the system). If that save fails the student is still registered and the CTE screen lists the missing choice.
  - **Students > CTE:** seats per track; Grade 11 choices (edit, with the ranking mark and where it came from); allocation preview then save; Grade 12 keeps last year's track; the no-seat list; place by hand with a written reason.
  - **Allocation:** rounds (1st choice, then 2nd, 3rd, 4th); ranking mark = last year's overall yearly average when complete, else the entry score; ties by entry score, then a repeatable draw; a placement is final; students are dealt evenly between a track's sections. It waits until every Grade 11 student has a choice.
  - **No seat:** students who get no seat are saved as "no seat"; the system admin, director, vice director and registrar see an alert on the dashboard and on the CTE screen until it is fixed (create more sections and run again, or place by hand).
  - Everything is saved by checked functions, audited, and all-or-nothing; capacities are enforced by the database.
- After running: (1) Structure > Sections: add a CTE section for each track. (2) Register a Grade 11 test student and rank the tracks. (3) Students > CTE: check the seats, preview the allocation, save it. (4) Make a track with no section and check the alert on the dashboard. (5) Check the Subjects screen shows the four CTE subjects in the list but not in the Grade 11/12 tick lists.
- Tested: SQL 001 to 017 from scratch on PostgreSQL 16 with a new test (`tests/sql/cte.test.sql`: section rules, a CTE section can never be a normal section, who may save choices, invalid choices, wrong round, capacity, all-or-nothing, final placements, no-seat rows, manual placement, Grade 12 keeping the track, direct writes refused, audit log); `npm test` passes (111 tests, 11 new for the allocation: rounds, no displacement, ties and the repeatable draw, no marks, no sections, Grade 12); the app builds; every new text exists in English and Amharic. **Not clicked through in a real browser or on a phone, and the new screens were not run against a real Supabase project.**
- Not in this update (part 2): teachers for CTE sections, marks entry and finalizing, CTE on report cards, rosters, yearly average and promotion, and the CTE track on the student profile. Until then the CTE subject is not in anyone's average. Until part 2 do not tick the CTE subjects into the Grade 11/12 lists (they are hidden).
- Decisions for you: (a) a Grade 11 repeater chooses the tracks again (assumed). (b) Promoting from Grade 11 to 12 needs nothing: Grade 12 reads last year's seat. (c) Capacity cannot be lowered below the number of seated students.

## Blueprint – roadmap of the next updates
- Edited: `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Run SQL: none. Apply after update 016.
- What changed: new section **6.2 Roadmap** lists the next updates in the agreed order (PIN done, CTE next, then the Website for staff, public content, results lookup, gallery and downloads, Step 9, deployment, polish), what each needs from the owner, the earliest go-live set, and the review findings each update closes. The build table row for the public website now says that its first part (10A, update 014) is built.

## Update 16 – Student PIN (made at registration, printed on the report card)
- Added: `supabase/migrations/016_student_pin.sql`, `src/lib/pin.js`, `src/pages/students/PinPanel.jsx`, `tests/pin.test.js`, `tests/sql/run.sh`, `tests/sql/stub.sql`, `tests/sql/pin.test.sql`
- Edited: `src/pages/students/RegisterPage.jsx`, `src/pages/students/StudentProfilePage.jsx`, `src/pages/reports/formData.js`, `src/pages/reports/FormCards.jsx`, `src/pages/reports/TemplateDesignerPage.jsx`, `src/lib/reportTemplate.js`, `src/lib/reportsData.js`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `016_student_pin.sql` (once, after 001-015).
- What changed:
  - **Every student has a 6-digit PIN.** No PIN is stored: it is worked out from the student's id, a version number and a secret key in a private table that the app cannot read. So the same PIN can be shown again and printed again. Existing students have one at once.
  - **Registration:** after saving, the screen shows the student ID and the PIN, with Copy and **Print slip** (a small card for the parent).
  - **Student profile:** a PIN panel (hidden until you press Show PIN) with Copy, Print slip and **Reissue PIN**. A reissue needs a written reason (at least 5 characters), makes a new PIN, stops the old one at once, and is recorded (who, why, when; never the PIN itself). The version can only change through Reissue.
  - **Who can see it:** system admin, registrar, director, vice director, and the homeroom teacher of the student's section this year. Unit leaders and other teachers cannot. Who may reissue: system admin, registrar, director, vice director (tell us if that should be fewer).
  - **Report card designer:** a new field **PIN** can be placed on the school's form. The preview shows a sample (123456), never a real PIN. Cards printed by someone who may not see PINs leave the box blank.
  - **Blueprint:** the PIN design is written into 4.11 (it replaces the old "stored as a hash" idea, because a hash cannot be printed again) and the CTE plan is written into the new section 4.12.
  - **SQL tests are now in the repo:** `bash tests/sql/run.sh` builds a scratch PostgreSQL database from all the migrations and runs every `tests/sql/*.test.sql` (needs a local PostgreSQL; see README).
- IMPORTANT: **keep the database backups.** The secret key is part of the data. A database rebuilt from the SQL files alone gets a new key and every PIN would change, so cards already printed would no longer match.
- After running: register a test student and check the PIN appears; open Report cards > Designer and place a PIN box; print a test card.
- Tested: SQL 001 to 016 from scratch on a local PostgreSQL, and 24 assertions (6 digits, the same PIN every time, well spread over 3000 ids, who can and cannot see it including visitors, the private key table cannot be read, reissue needs a reason, the old PIN stops working, the version cannot be changed directly, the record of reissues, the audit log). `npm test` passes (100 tests) and the panel was run against a fake database in English and Amharic (7 checks). Not clicked through in a real browser; printing the slip and a card on paper was not tested.
- Not in this update: the results lookup on the public site (it will use the PIN, with a limit on wrong tries) and the CTE system (planned in 4.12).

## Import update 4 – every date is entered in the Ethiopian calendar
- Added: `src/components/EcDateInput.jsx`, `src/lib/ecDateParts.js`
- Edited: `src/pages/staff/StaffFormPage.jsx`, `src/pages/staff/StaffListPage.jsx`, `src/pages/attendance/RollCallPage.jsx`, `src/pages/structure/YearsPage.jsx`, `src/pages/structure/CalendarPage.jsx`, `src/lib/staffImporter.js`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `tests/importTemplate.test.js`, `docs/CHANGELOG.md`
- Run SQL: none. The database still stores standard (Gregorian) dates.
- What changed:
  - New date input: day, month (with Pagume) and year in the Ethiopian calendar, and the standard (GC) date shown underneath, like the student date of birth. It replaces every browser date picker: staff date of birth and hire date, attendance date, semester start/end, new academic year start/end, school calendar from/to.
  - A date left half-filled or impossible (for example Pagume 6 in a normal year) is flagged and blocks saving, instead of being saved as empty.
  - Staff import: date of birth and hire date are now written as Ethiopian dd/mm/yyyy (same as the student date of birth). Staff export shows both the Ethiopian and the standard date.

## Import update 3 – CSV downloads next to the Excel ones
- Edited: `src/lib/importer.js`, `src/lib/staffImporter.js`, `src/lib/exporter.js`, `src/pages/students/ImportPage.jsx`, `src/pages/staff/StaffImportPage.jsx`, `src/pages/students/StudentListPage.jsx`, `src/pages/staff/StaffListPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `tests/importTemplate.test.js`, `docs/CHANGELOG.md`
- Run SQL: none.
- What changed: for computers with no Excel-compatible program, both import pages also offer a **CSV template**, and both lists offer **Download CSV** next to Download Excel. CSV has no dropdowns. Uploads accept CSV or .xlsx as before.

## Import update 2 – dropdowns and lists in the templates, Excel export of students and staff
- Added: `src/lib/exporter.js`
- Edited: `src/lib/importer.js`, `src/lib/staffImporter.js`, `src/pages/students/ImportPage.jsx`, `src/pages/staff/StaffImportPage.jsx`, `src/pages/students/StudentListPage.jsx`, `src/pages/staff/StaffListPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `tests/importTemplate.test.js`, `package.json`, `package-lock.json`, `docs/CHANGELOG.md`
- Run SQL: none. New library: `fflate` (run `npm install`).
- What changed:
  - **Templates have dropdowns.** Students: sex, grade, stream, shift, enrollment status, and section (names that exist in the chosen academic year). Staff: staff type, sex, employment status, and department (from the database). A **Lists** sheet shows the real sections / departments. Dropdowns cover the first 1000 rows.
  - **Download Excel** button on the student list and the staff list. It exports everyone matching the current search and filters (all pages, not only the 50 shown), with headers in the page language. Students include the main guardian.

## Import update 1 – Excel templates for students, and bulk staff import
- Added: `src/pages/staff/StaffImportPage.jsx`, `src/lib/staffImporter.js`, `tests/importTemplate.test.js`
- Edited: `src/lib/importer.js`, `src/pages/students/ImportPage.jsx`, `src/pages/staff/StaffLayout.jsx`, `src/App.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `package.json`, `package-lock.json`, `docs/CHANGELOG.md`
- Run SQL: none. New library: `write-excel-file` (run `npm install`).
- What changed:
  - **Student template** is now an Excel (.xlsx) file: bold header row (first_name, father_name, ...), one example row, and an *Instructions* sheet. CSV uploads still work.
  - **Staff > Import staff** (admin, director, vice director): download an Excel template, fill one row per person, upload, check the preview, import. Checks names, sex, staff type, dates, email, department name, duplicate employee IDs. A results file can be downloaded.

## Mobile update 1 – one-letter language button, simpler dashboard, phone-friendly semester and department editing
- Added: nothing.
- Edited: `src/components/LangSwitch.jsx`, `src/components/Shell.jsx`, `src/pages/DashboardPage.jsx`, `src/pages/structure/YearsPage.jsx`, `src/pages/staff/DepartmentsPage.jsx`, `src/lib/dashboard.js`, `src/lib/dashboardData.js`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `tests/dashboard.test.js`, `tests/nav.test.js`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: `src/lib/recent.js` (uploading cannot remove files: delete it by hand in GitHub or your folder)
- Run SQL: none. No database change, no new library.
- What changed (phone views; desktop layouts are not changed, except the two removals):
  - **Language button.** On phones (640 px or less) the "English | አማርኛ" pill is one round 44 px button showing **E** (page is English) or **A** (page is Amharic). Press it to switch; the letter changes. Top bar and login page. Wide screens keep the pill.
  - **Dashboard.** The "Accounts without a role" tile (system admin) is removed from *At a glance*, and the **Recently opened** block is removed, together with the code that remembered pages (`recent.js`) and the dashboard query for accounts without a role. Removed on every screen size. The two unused texts are removed from the English and Amharic files.
  - **Academic years.** On a phone each semester is a card: Start and End dates under their own labels (side by side above 420 px), then Save and Lock at full width. No sideways scrolling.
  - **Staff > Departments.** Each department is a card with Name, Amharic name and Leader stacked at full width, then Save. No sideways scrolling.
  - Section 11.11 of the blueprint describes all of this; 11.4 and 11.7 were corrected where they mentioned the removed items.
- After this update: (1) open the system on a phone: top right shows a round E; tap it, the page turns Amharic and the button shows A; tap again, back to English. (2) Sign in as the system admin: *At a glance* has no "Accounts without a role" and the dashboard has no "Recently opened". (3) Structure > Academic years: each semester is a card with both dates visible without scrolling sideways; change a date and press Save. (4) Staff > Departments: each department is a card; edit a name, choose a leader, Save. (5) Repeat in Amharic. (6) On a computer, both tables look as before.
- Tested: the app builds (staff and public) and `npm test` passes (**86 tests**: the 2 tests of the deleted recent-pages code were removed with it, none other; the English and Amharic texts match; the card-table label test covers the two new card tables). **Not** tested in a real browser or on a phone, in either language.
- Notes: the browser may still hold old, unused entries named `hmm.recent.<id>` from the earlier feature; they do nothing and go away when site data is cleared. The public website was not changed (it already has its own single language link).
- Decisions for you: (a) the button shows the *current* language; if you want it to show the language it switches *to*, say so. (b) The two dashboard removals apply on every screen size. (c) Other tables you would like turned into phone cards (for example calendar entries, subjects, sections)?

## Update 015 – delete staff and school forms; a renamed person's name reaches their dashboard
- Added: `supabase/migrations/015_delete_and_name_sync.sql`
- Edited: `src/lib/AuthContext.jsx`, `src/lib/formImages.js`, `src/pages/staff/StaffFormPage.jsx`, `src/pages/reports/ReportTemplatesPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `015_delete_and_name_sync.sql` (once, after 001-014).
- What changed:
  - **Name on the dashboard.** The dashboard shows the name stored on the person's login (`profiles`). It was copied once, when the account was linked, and never updated, so renaming a staff member changed the staff list but not the person's own dashboard. The database now copies the names (English and Amharic) to the linked login every time the staff record changes, and the SQL file also corrects every login that is already linked. In the app, the signed-in person's profile is re-read when they come back to the browser tab (and immediately if they edit their own record), so they see the change without signing out. A failed read never signs anyone out or clears anything.
  - **Delete a staff member** (teaching or non-teaching): staff page > **Delete staff member** (system admin, director, vice director). A dialog lists what will change (assignments removed, homeroom and unit-leader roles cleared, login loses its role). The database refuses: a person with assignments in a **closed** academic year (use the status resigned, transferred or retired); a person **with a login**, unless the system admin does it; your own record. Marks and attendance already entered are kept. Each deletion is in the audit log.
  - **Delete a school report card form:** Reports > School forms > **Delete** next to *Switch off* (same three roles). A dialog says what goes (all versions and the blank page images). The form is removed by the function `delete_report_template`, then the app removes its page images from the private bucket (new storage delete rule for the same roles). Grades whose form was deleted print on the built-in card again.
  - New texts exist in English and Amharic.
- After running: (1) rename a staff member who has a login, then sign in as that person (or reopen their tab): the dashboard shows the new name. (2) Create a test staff member without a login and delete it; check that it is gone from the list. (3) Try deleting a teacher who taught in a closed year: the message says to use the status instead. (4) Create a test form on Reports > School forms and delete it; check in Supabase Storage that its folder in `report-forms` is gone.
- Tested: the app builds (staff and public) and `npm test` passes (88 tests, none added or removed; the English and Amharic texts match). Migrations 001-015 were run in order on a local PostgreSQL (Supabase pieces replaced by stand-ins) and checked as different roles: the profile name follows a rename, an Amharic name that is cleared is cleared on the login; a registrar cannot delete staff; closed-year history, a linked login (non-admin) and your own record are refused; deleting a teacher removes the open-year assignment and clears the homeroom; deleting a linked teacher removes the login's role; three deletions appear in the audit log; a form is deleted with both its versions, a registrar cannot, a direct table delete is refused, an unknown form is reported; storage images can be deleted by the administration and not by a registrar. **Not** tested in a real browser, against the Supabase service itself, or in Amharic on screen; the Amharic wording of the new texts needs a native reader's check.
- Notes: deleting a staff member does **not** delete the Supabase login account (Authentication > Users); remove it there if the person should be gone completely. A person who left the school is usually better kept with the status resigned, transferred or retired.

## Step 10A – Public website, first part (home, about, academics, admissions, contact)
- Added: `public.html`, `src/public/` (main, PublicApp, pages, i18n, texts, siteInfo, validate, api, public.css), `supabase/migrations/014_step10a_public_site.sql`, `tests/publicSite.test.js`
- Edited: `vite.config.js` (two separate builds), `package.json` (new script `build:public`), `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `014_step10a_public_site.sql` (once, after 001-013).
- What changed:
  - **A separate, light public entry** (`public.html`, about 24 KB of its own code) in English and Amharic with the same language switch and Ethiopian dates. It does not load the administration code. No sign-in, no sign-up. A small "Staff sign in" link in the footer leads to the administration system (`index.html`).
  - **Pages:** Home (welcome, live announcements, quick links), About, Academics (grades, streams, subjects of the current year, semester dates and holidays read from the system), Admissions (requirements, dates, fees and a pre-registration form), Contact (details and a message form).
  - **What visitors can do in the database:** read live announcements; add a pre-registration or a message only through `submit_application()` and `submit_contact_message()`; read the calendar and subject lists through `public_calendar()` and `public_academics()`. They have no access to students, marks, staff, guardians or any other table. A hidden trap field discards robots; a safety limit allows at most 40 applications and 60 messages per hour for the whole school.
  - **Who reads them:** applications: registrar, director, vice director. Messages: director, vice director. Announcements: written by the director and vice director (the system admin cannot publish).
  - **School facts are not invented.** Phone, email, address, map link, office hours, admissions requirements, dates, fees and the About texts live in `src/public/siteInfo.js`. Anything left empty is not shown (the page says to ask the school office).
- After running: open `public.html`. Send a test pre-registration and a test message, then in Supabase open the tables `admission_applications` and `contact_messages` to see them. Add a test announcement (`is_published` true) and check that it shows on the Home page.
- Hosting: make two deployments from the same repository. **Vercel:** two projects; staff project keeps build command `npm run build`, public project uses `npm run build:public` (output directory `dist` for both; same two environment variables in both). **VPS later:** two Caddy blocks, one folder per build, for example `yourschool.com.et` (public) and `staff.yourschool.com.et` (staff).
- Tested: `npm test` passes (88 tests, 8 new). The app builds. Migration 014 was run after 001-013 on a local PostgreSQL: visitors see only live announcements, cannot read or write the core tables, cannot insert applications or messages directly, robots and bad dates, phones and grades are refused, and the hourly limit stops a flood. Every page was rendered on the server in English and Amharic. **Not** tested in a real browser, on a phone, with a screen reader or against the Supabase service itself; the Amharic texts need a reader's check.
- Not built yet (blueprint 4.11): the screens for staff to read and answer applications and messages and to write announcements (until then use Supabase Table Editor), news and events, photo gallery, downloads, staff page, and the **results lookup with student ID and PIN** (needs PIN issuing, publishing of results and the same calculation on the server).
- Next: the staff screens for the public site, then the results lookup. Decisions for you: (a) the real phone, email, address, map and office hours; (b) admissions requirements, dates and fees; (c) the history, mission and director's message; (d) is the Amharic wording right?

## Step 7A, fourth update – a faster form designer (workspace, column types, delete and undo)
- Edited: `src/pages/reports/TemplateDesignerPage.jsx`, `src/styles.css`, `src/i18n/en.js`, `src/i18n/am.js`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Added: nothing. Delete: nothing.
- Run SQL: none. No database change, no new library, no change to the saved layout.
- What changed:
  - **One workspace.** A top bar that stays in view (tools, page switch, Undo, Redo, test print, replace form, Save). The year, grade, stream, section and student are now at the top instead of below the form. The subjects and student-information list is on the left, the settings of the selected item, the warnings and the list of placed items on the right; both stay in view while scrolling. The form can be zoomed.
  - **Column type before drawing.** One Column tool with a list of types (Semester 1, Semester 2, Yearly average, Pass/Fail) instead of a type chosen after drawing. The rectangle and the finished column show the type by colour and a short label. After a column the next missing type is ready, so the four can be drawn one after another.
  - **Delete and undo.** A ✕ on the selected item, a Delete button at the top of the right panel, the Delete key, a ✕ on every placed subject, field and list entry, and Undo / Redo (buttons, Ctrl+Z, Ctrl+Y) for the unsaved layout. Keys V, T, C choose the tools; Esc stops; arrow keys move the selected item.
  - Section 10 rules applied to the new layout: palette tokens, 44 px controls (the round ✕ on the form is 28 px; the Delete button and key are the 44 px ways), logical properties, no new animation, Amharic line height. New texts exist in English and Amharic.
- After this update: open Reports > School forms, open a form that has its blank form chosen. Pick "Semester 1" in the list next to Column and draw it, then draw the next three; click a subject in the left list and then its ✕; press Delete on a selected box; press Ctrl+Z; choose a section and a student at the top and check the values; save.
- Tested: the app builds and `npm test` passes (80 tests, none added or removed). **Not** tested in a real browser, with a real mouse, in Amharic, on a real form or printer; the earlier browser-simulation checks of the designer are not in the project and were not repeated. Contrast and sizes were set in the style sheet, not measured.
- Next: please try the designer on the school's real blank form in English and Amharic. Decisions for you: (a) is the Amharic wording right? (b) should the Column tool stay on after each column (it does now), or return to Select every time?

## Step 7A, third update – the school's form prints only finalized subjects
- Edited: `src/lib/reportTemplate.js`, `src/pages/reports/formData.js`, `src/pages/reports/FormCards.jsx`, `src/pages/reports/TemplateDesignerPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `tests/reportTemplate.test.js`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Added: nothing. Delete: nothing.
- Run SQL: none. No database change (it reads the existing finalize locks, table `mark_locks`).
- What changed:
  - **A subject that is not finalized prints nothing on the school's form.** A semester box needs that semester finalized for the subject; the yearly average and Pass/Fail need both semesters; the overall average, rank and pass/fail of the year need every subject finalized.
  - **A note above the cards** (not printed) lists the subjects and semesters not finalized yet, so a blank box is explained: \"... not finalized for this section ... Finalize them in Marks > Enter marks.\"
  - **The designer's preview** with a real student follows the same rule, with a short line saying so.
  - Name, ID, year, days absent and the other non-result fields are not affected. The plain built-in card is unchanged.
- After this update: in Marks > Enter marks finalize one subject for a semester, then print the section's cards on the school's form. Only that subject's box for that semester should show a value; everything else that needs a finalized subject stays blank, and the note names what is missing. Finalize the rest and print again.
- Tested: `npm test` passes (79 tests, 7 new for the finalized rule). The app builds. In the browser simulation, the printing check (12 checks) covers some subjects finalized and none finalized, and the designer check (35 checks) still passes. **Not** tested against the real database locks, a real browser or paper.
- Next: the school's real blank report card (PDF or scan) and section 8, item 11. Decision for you: should the plain built-in card also show only finalized subjects?

## Step 7A, second update – the form designer works like the rectangle tool in Paint
- Edited: `src/pages/reports/TemplateDesignerPage.jsx`, `src/lib/reportTemplate.js`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `tests/reportTemplate.test.js`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Added: nothing. Delete: nothing.
- Run SQL: none. No database change (the layout already stores x, y, width and height).
- What changed:
  - **Nothing is added automatically any more.** After you load the form and choose the grade, a list \"Place on the form\" shows the grade's subjects and the student information and totals (name, overall average, rank and so on).
  - **Draw a rectangle:** click a name in the list, then press, drag and release on the form. The rectangle you draw (shown dashed while you drag) is the position and size of that subject row, column or field. Dragging in any direction works; a plain click gives a normal size. After a subject, the next subject without a row is ready.
  - **Draw the subjects table:** one rectangle over the whole table; the subjects that have no row yet are divided evenly inside it, one row each.
  - **Edit the width and height:** drag the corner of any placed item (both change together), or type the width and height in the side panel. Items move in any direction by dragging or with the arrow keys.
  - A single field now keeps the height of its rectangle when printed.
- After this update: open Reports > School forms, open a form, choose the blank form and the grade, click \"Maths\" in the list and drag a rectangle over its line on the form, then try \"Draw the subjects table\", \"Draw a column\" and the student name and overall average, drag a corner to resize, and print a test page.
- Tested: `npm test` passes (73 tests, 4 new for the rectangle rules). The app builds. In a browser simulation with a fake database, 35 checks passed on the new workflow (drawing in every direction, plain click, table rectangle, resize by corner, move, keys, save). **Not** tested in a real browser with a real mouse or on paper; touch screens are not supported by the designer.
- Next: still the school's real blank report card (PDF or scan) to try it on, and section 8, item 11.

## Step 7A – the school's own report card forms
- Added: `supabase/migrations/013_step7a_report_templates.sql`, `src/lib/reportTemplate.js`, `src/lib/formImages.js`, `src/pages/reports/ReportTemplatesPage.jsx`, `src/pages/reports/TemplateDesignerPage.jsx`, `src/pages/reports/FormSheet.jsx`, `src/pages/reports/FormCards.jsx`, `src/pages/reports/formData.js`, `tests/reportTemplate.test.js`, `tests/i18n.test.js`
- Edited: `package.json` and `package-lock.json` (new library `pdfjs-dist`, loaded only when a PDF is chosen), `src/App.jsx`, `src/lib/nav.js`, `src/pages/reports/ReportsLayout.jsx`, `src/pages/reports/ReportCardPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run: `npm install` (once, for the new library). **Run SQL: `013_step7a_report_templates.sql`** in the Supabase SQL editor, once, after 001 to 012. It creates the two template tables with their security rules, the function that saves a version, and the private storage bucket `report-forms`.
- What changed:
  - **Reports > School forms** (administration only): list of forms, "New form", and a designer per form.
  - **Designer:** upload a PDF or scan, place subject rows (first and last line, the rest spread evenly), columns and single fields, move them by dragging or with the arrow keys, set the printer adjustment, see warnings about subjects without a row, preview with a real student, print a test page, save as a new version.
  - **Reports > Report cards:** prints on the school's form when the grade has one ("Print on" lets you choose the plain card); a missing mark leaves the box blank, never a zero.
  - **Security:** only the system admin, director and vice director create forms and versions; every role with a login can read them; versions and page images can never be changed or deleted; the bucket is private.
  - A test now checks that every English text has an Amharic text and the same {placeholders} (all existing texts already did).
- After this update: log in as an administrator, open Reports > School forms, create a form for your grades, choose your blank report card (PDF or scan), click the first and last subject line, add the Semester 1, Semester 2 and Average columns, add the name, ID and rank fields, preview with a student, print a test page and hold it against the blank form, adjust, and save. Then open Reports > Report cards for a section of that grade and print. Check it on the real paper. Also check as a teacher that the School forms tab is not shown.
- Tested: `npm test` passes (69 tests, 14 new). The app builds. On PostgreSQL with stand-ins for the Supabase parts, 29 database checks passed (who may create and save, bad layouts refused, versions and images cannot be edited or deleted, audit log). In a browser simulation with a fake database, the designer workflow (25 checks) and printing two students on a two-page form (9 checks) passed. **Not** tested: a real PDF or scan, a real browser, a real printer, the real Supabase storage, Amharic text on paper.
- Known limits: the printed batch does not list students affected by a subject without a row; only yearly forms are used when printing; no "shift" field; the designer is for a computer.
- Next: send the school's real blank report card (PDF or scan, front and back) so the designer can be tried on it, and answer section 8, item 11 (extra boxes, which grades share a form, paper size, conduct and remarks).

## UI v2, Part E – phone and Amharic polish
- Added: `tests/stackTables.test.js`
- Edited: `src/pages/staff/StaffListPage.jsx`, `src/pages/staff/AssignmentsPage.jsx`, `src/pages/staff/StaffFormPage.jsx`, `src/pages/marks/ResultsPage.jsx`, `src/pages/marks/EntryPage.jsx`, `src/pages/marks/StructureEditor.jsx`, `src/styles.css`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: none. No database change. No new texts, so no change to the language files.
- What changed:
  - **Cards on phones:** staff list, teacher assignments (both tables) and Marks > Results (both views) become cards below 720 px, like the student list.
  - **Sticky action bar below 640 px:** Back/Next/Save on registration, Save on the staff form, Save/Delete in the structure editor, Finalize/Reload on the marks grid.
  - **Touch targets of 44 px** on phones and touch screens: the "Move to" menu, mark cells, table and breadcrumb links, the close button of messages, checkboxes.
  - **Amharic:** long labels wrap in buttons, tabs, pills, menu and tiles; looser line height; smaller status buttons on a phone.
- After this update: on a phone (or a narrow window), in English and Amharic, open Staff, Staff > Teacher assignments, Marks > Results, the registration form, the marks grid and the allocation board; check that nothing is cut off, the bottom bars stay in reach and every button is easy to tap.
- Tested: `npm test` passes (55 tests, 2 new: every cell of a card table has a label, and the three tables use the card layout). The app builds. **Not** viewed in a real browser or on a phone, and not on an old computer.
- Next: Part F waits for the school's logo and official colors (section 8, item 6). Other open work: the report card template designer (4.8.1, needs the school's blank form), Step 9 (timetable and per-period attendance) and Step 10 (public website).

## UI v2, Part D – remaining animation and shaped loading placeholders
- Added: `src/lib/motion.js`, `tests/motion.test.js`
- Edited: `src/lib/ui.jsx`, `src/components/Shell.jsx`, `src/pages/attendance/RollCallPage.jsx`, `src/pages/marks/EntryPage.jsx`, `src/pages/students/AllocationPage.jsx`, `src/pages/students/StudentListPage.jsx`, `src/pages/reports/RosterPage.jsx`, `src/styles.css`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: none. No database change. No new texts, so no change to the language files.
- What changed:
  - **Language switch:** a quick cross-fade of the page text; the page is not reloaded, so a half-filled form stays.
  - **Roll call:** smoother color change between statuses; the counts nudge when they change; one gentle pulse for a student who has just reached the absence limit.
  - **Marks grid:** a cell above its maximum flashes terracotta once; totals, result and class average count to the new value.
  - **Allocation board:** cards glide to their new column; student counts count to the new number; a column that becomes unbalanced pulses once.
  - **Loading:** table, card and form shaped placeholders (student list, roster, roll call, marks grid, allocation board).
  - Everything is switched off by "reduce motion"; counting numbers are read out by screen readers as their final value only.
  - **Documentation repair:** the report card and public website revision had been made on an older copy of the blueprint and changelog and had dropped the Part C notes. They are restored here (Part C section 11.5 "As built", the Part C changelog entry, and the progress lines).
- After this update: open the roll call, change a few students and watch the counts; save a student up to the absence limit and look for the single pulse; in the marks grid type a mark above the maximum, and change a valid mark and watch the totals; on the allocation board move students by drag and by the "Move to" menu; switch language on a half-filled registration form; try the whole thing once with the system's "reduce motion" setting on (nothing should move).
- Tested: `npm test` passes (53 tests, 7 new for the count steps, the pulse and glide logic). The app builds. A browser simulation (jsdom) rendered the new loading shapes, the nudge (not on first show, yes after a change) and the counting number (starts as is, moves, ends exactly on the new value, screen reader text is the final value). It was **not** run in a real browser: the gliding of cards and the pulses depend on real layout, which the simulation does not have, so they, and the look on a phone and an old school computer, still need your check.
- Next: Part E (phone and Amharic polish), after you have tried Part D.

## Blueprint revision – report card templates and public website plan
- Added: nothing
- Edited: `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: none. No application code or database changed.
- What changed:
  - **4.8.1 Report card templates (planned, Step 7A):** upload the school's own blank form, link each printed row to a subject, place single fields, preview and print. Values come from the existing engine; missing marks stay blank; warnings when the form and the subject list differ.
  - **4.11 Public website (planned, Step 10):** no sign-in or sign-up; pages and features; results lookup with student ID plus a school-issued PIN (hash stored, only published results, attempt limits); admissions pre-registration; contact form.
  - **Publisher permission:** the director, vice director and staff they choose can publish public content; the system admin cannot.
  - Roles (section 3), safety (4.10), tables (5), build phases (6), decisions (7) and open questions (8, items 11 to 13) updated. Parent and student logins removed from the plan.
- After running: nothing to run. Please answer section 8, items 11 to 13, starting with the report card PDF.
- Known limits: planning only; hosting (undecided) affects good web addresses and per-visitor limits on the public site.

## UI v2, Part C – dialogs, saved-row highlight, unsaved changes and clearer errors
- Added: `src/components/Dialogs.jsx`, `src/lib/rowflash.js`, `tests/rowflash.test.js`
- Edited: `src/App.jsx`, `src/lib/ui.jsx`, `src/styles.css`, `src/i18n/en.js`, `src/i18n/am.js`, `src/pages/marks/EntryPage.jsx`, `src/pages/marks/StructureEditor.jsx`, `src/pages/reports/PromotionPage.jsx`, `src/pages/staff/DepartmentsPage.jsx`, `src/pages/staff/StaffFormPage.jsx`, `src/pages/structure/CalendarPage.jsx`, `src/pages/structure/SectionsPage.jsx`, `src/pages/structure/SubjectsPage.jsx`, `src/pages/structure/YearsPage.jsx`, `src/pages/students/RegisterPage.jsx`, `src/pages/students/StudentParts.jsx`, `src/pages/students/StudentProfilePage.jsx`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: none. No database change.
- What changed:
  - **Styled dialogs** replace all 13 plain browser confirm windows (delete section, calendar entry or guardian; close year; finalize or reopen marks; save or delete a mark structure; remove a login; change stream or status; create many sections; approve promotion). Each one names the action, says what changes, and has a button worded as the action. Dangerous ones start on Cancel. Escape or a tap outside cancels; focus stays in the dialog and returns afterwards.
  - **Unsaved changes:** the registration form and the mark structure editor ask before a link inside the app (or closing the tab) loses typed data. Switching language does not ask.
  - **Saved-row highlight:** an added or changed row glows gold for two seconds on academic years, calendar, subjects, sections and departments.
  - **Messages:** errors have a close button and stay until closed. In registration step 1, names, sex and date of birth show their message under the field and focus moves to the first problem. The marks grid shows a green ring on a saved cell and a clear warning while any mark is not saved.
  - English and Amharic texts for everything new. The Amharic wording is new and should be read by a native speaker.
- After this update: try deleting a calendar entry or a section and cancel with Escape; finalize marks; start registering a student, type a name and click a menu item (you should be asked), then try the same with a language switch (you should not). Check the dialog on a phone in both languages.
- Tested: `npm test` passes (46 tests, 5 new for the row highlight logic). The app builds; every dialog and message text exists in English and Amharic with the same placeholders. A browser simulation (jsdom, with a stand-in for the database) checked the real app: the delete dialog (alertdialog role, red primary button named for the action, focus on Cancel, Escape and Cancel delete nothing, focus returns to the opener, Tab stays inside, Confirm deletes), registration (inline errors, `aria-invalid` and linking, focus on the first problem, the message disappears when fixed, the leave-page dialog with Stay and Leave, no prompt when switching language or when the form is untouched), a failed save (error stays after 5 seconds and the close button removes it), and the highlight hook (no flash on first load or filter change, flashes changed and added rows, goes away). It was **not** run in a real browser: the look of the dialog on a phone, the gold highlight and the Back-button behaviour still need your check.
- Next: Part D (the remaining animation) and Part E (phone and Amharic polish), after you have tried Part C.

## UI v2, Parts A and B – sidebar, breadcrumbs and role dashboards
- Added: `src/components/NavIcon.jsx`, `src/components/Breadcrumbs.jsx`, `src/lib/nav.js`, `src/lib/recent.js`, `src/lib/dashboard.js`, `src/lib/dashboardData.js`, `tests/nav.test.js`, `tests/dashboard.test.js`
- Edited: `src/components/Shell.jsx`, `src/pages/DashboardPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: none. No database change.
- What changed:
  - **Part A, navigation:** a sidebar with icons replaces the row of tabs at the top. On phones and tablets it is a drawer opened by a menu button. The menu shows only what the role can use (Staff is hidden from teachers). A breadcrumb line shows where you are (Dashboard > Students > Register student) and a "Skip to content" link appears on the first Tab. Printing hides the sidebar and breadcrumb.
  - **Part B, dashboard:** under the welcome banner: **At a glance** tiles (students, sections, active staff, absent today, and for the system admin accounts without a role; a teacher sees only their own), **What would you like to do?** shortcuts for each role (for example roll call and marks for teachers, register a student and section allocation for the registrar, promotion for the director), **Recently opened** pages, and the modules list. Friendly empty states with one action when there is no current academic year, no students yet, or a teacher has no section yet.
  - English and Amharic texts for everything new. The Amharic wording is new and should be read by a native speaker.
- After this update: open the dashboard as a teacher, the registrar and the director; check the menu items, the shortcuts and the tiles; open a student's page and check the breadcrumb; on a phone, open and close the menu.
- Tested: `npm test` passes (41 tests, 10 new for menu by role, breadcrumbs, recent pages, shortcuts, tiles and empty states). The app builds. Every new English and Amharic key exists in both languages. A browser simulation (jsdom, with a stand-in for the database) rendered the real app and checked: the teacher menu has no Staff, tiles and shortcuts per role, the three empty states, the Amharic menu and shortcuts, the breadcrumb on Students > Register student, the active menu item, the recent-pages list, and the drawer (menu button opens it, Escape and the dark area close it), with no console errors. It was **not** run in a real browser: the look of the sidebar, the drawer on a real phone, spacing and the new motion still need your check, in English and Amharic.
- Next: Part C (styled dialogs, saved-row highlight, inline errors) after you have tried A and B.

## Blueprint update – UI v2 plan (user-friendly interface and animation)
- Added: nothing
- Edited: `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: none. No application code or database changed.
- What changed: Step 8 (testing) is recorded as done by the school owner. New **section 11, UI v2 plan**, in six parts: A navigation and orientation (left sidebar, role-aware menu, breadcrumbs, skip link), B "my work" dashboard per role (shortcuts, stat tiles, empty states), C feedback and safety (styled dialogs instead of the browser confirm window, saved-row highlight, inline errors, unsaved-changes warning), D animation (CSS only, same rules as 10.6), E phone and Amharic polish, F branding and print polish (when the logo is decided). It also lists acceptance checks and four questions for the school owner (11.10). The progress line, the step table (section 6), the decisions list (section 7) and 10.8 point to it.
- Next: answer the questions in 11.10, then Parts A and B are built as the first UI v2 update.

## Step 7 – Reports, report cards and year-end promotion
- Added: `supabase/migrations/012_step7_promotion.sql`, `src/lib/reports.js`, `src/lib/reportsData.js`, `tests/reports.test.js`, `src/pages/reports/` (ReportsLayout, ReportsParts, RosterPage, ReportCardPage, SheetsPage, PromotionPage)
- Edited: `src/App.jsx`, `src/components/Shell.jsx`, `src/pages/DashboardPage.jsx`, `src/lib/roles.js`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `012_step7_promotion.sql` (once, after 001-011). It only adds one function; no existing data is changed.
- What changed:
  - **Reports** in the main menu with four tabs: **Section roster** (yearly average per subject, overall average, rank, pass or fail, class averages), **Report cards** (one student or the whole section, one page per student, printed from the browser in the page language), **Subject sheets** (one subject in one section with rank, highest, lowest, class average, number passed) and **Promotion**.
  - **Promotion rule (decided):** overall yearly average at or above the pass mark moves up (Grade 12 graduates); otherwise the student repeats. The screen suggests, the director, vice director or system admin approves. Students with missing marks get no suggestion.
  - **Database:** new function `apply_promotions` saves a whole group of decisions all or nothing. It creates the new-year enrollments (no section yet; Grade 10 to 11 needs a stream), marks Grade 12 graduates, writes the `promotions` rows and is audited.
  - **Not included (by decision or later):** export to Excel or PDF (skipped), changing a saved decision, a two-language card.
- After running: sign in as the director, open **Reports > Promotion**, choose the old and new year and a grade, check the table and approve; then sign in as the registrar and place the new students on **Students > Section allocation**. Before that, make sure the new academic year exists (School structure > Academic years).
- Tested: SQL 001 to 012 run in order on a local PostgreSQL. `apply_promotions` was checked as a teacher and a registrar (both refused), with an earlier target year (refused), with a Grade 10 student without a stream (refused and nothing else in the same call saved), Grade 11 graduating and Grade 12 moving up (refused), a full valid batch (3 moved up, 2 repeating, 1 graduated; streams, statuses and no section as expected), and a second decision for the same student (refused); 6 promotion rows and 6 audit lines. `npm test` passes (31 tests, 6 new for ranking, suggestion, incomplete students and averages). The app builds, and every new English and Amharic text key exists in both languages. The screens were **not** clicked through in a real browser or on a phone, and printing was not tried: test Roster, Report cards (print preview) and Promotion on your Supabase first. The Amharic wording is new and should be read by a native speaker.

## Step 6 fix – Attendance summary showed zeros when semester dates were empty
- Added: `supabase/migrations/011_step6_fix_semester_dates.sql`, `tests/semesterDates.test.js`
- Edited: `src/lib/attendance.js`, `src/pages/attendance/AttendanceParts.jsx`, `src/pages/attendance/RollCallPage.jsx`, `src/pages/attendance/SummaryPage.jsx`, `src/pages/attendance/FlagsPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `011_step6_fix_semester_dates.sql` (once, after 001-010). No existing record is changed.
- **Cause:** the summary counts only records dated between the chosen semester's start and end dates. When those dates were empty, nothing matched, so present, absent, late, excused and days all showed 0, while the roll call had saved the records (the old rule only checked the dates when they existed).
- **Fix:** (1) attendance cannot be saved until both semesters have start and end dates (clear message: set them under School structure > Academic years); (2) if a semester has no dates, the summary and the absence-limit list use the whole year instead of zeros; (3) a warning is shown on the Roll call, Summary and Absence limit screens.
- **What you must do after running it:** open **School structure > Academic years** and set the start and end dates of both semesters of every year that has attendance. Then the semester summary counts per semester.
- Tested: SQL 001 to 011 in order on a local PostgreSQL. The problem was reproduced first (2 absent + 1 late saved, summary showed 0 for the chosen semester, 2 and 1 for the whole year). After the fix: summary equals the raw table for a teacher, the registrar and the director; saving with empty dates, with only one semester dated, and outside both semesters is refused; with both dated it works. `npm test` passes (25 tests) and the warning component was rendered in English and Amharic. The three screens were not clicked through in a real browser.
- Not changed: records saved on dates that lie outside the dates you later set stay in the database; they appear in no semester total. Check the dates before real use.

## Step 6 – Daily attendance
- Added: `supabase/migrations/010_step6_attendance.sql`, `src/lib/attendance.js`, `tests/attendance.test.js`, `src/pages/attendance/` (AttendanceLayout, AttendanceParts, RollCallPage, SummaryPage, FlagsPage)
- Edited: `src/App.jsx`, `src/components/Shell.jsx`, `src/pages/DashboardPage.jsx`, `src/lib/roles.js`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `010_step6_attendance.sql` (once, after 001-009).
- What changed:
  - **Daily roll call:** pick year, section and date (previous and next school day buttons; Ethiopian date shown). Everyone starts as present; change the exceptions (absent, late, excused) and save. Excused needs a note. Saving again updates the same day; unchanged students are not rewritten.
  - **Rules in the database:** Monday to Friday only, no holidays, exam days or breaks, no future dates, inside the semester dates, closed year read-only, per-period records refused until Step 9. Teachers (and unit leaders who teach) can change only the **last 3 school days** and only their own sections; the system admin, director and vice director can correct any school day of an open year. Registrars and other unit leaders can read only. Every change is audited.
  - **Absence limit:** school default 5 per semester (setting `absence_threshold`); each section can have its own number, changed by its homeroom teacher or the administration and recorded in the audit log. Only absent counts; late and excused do not.
  - **Summary and Absence limit screens:** totals per student per semester, and the list of students at or above the limit for the people allowed to see them. These are screens, not messages; notifications come in Step 9.
  - **Policy change:** the director and vice director can now write attendance (before, only the system admin could). The old two write rules were replaced by one.
- After running: sign in as a homeroom teacher, open **Attendance**, mark one student absent and save; try a date older than 3 school days (refused), then sign in as the director and correct it.
- Tested: SQL 001 to 010 run in order on a local PostgreSQL and checked as a homeroom teacher, another teacher, the director, a registrar and a unit leader (save, repeat save, change, note rule, window, weekend, holiday, future date, per-period, delete, threshold change and audit, summary, flags, closed year). The app builds and `npm test` passes (20 tests). The three screens were rendered in a simulated browser against a mock backend (English and Amharic, saving, the note check); they were **not** clicked through in a real browser or on a phone. Test a real save on your Supabase first.

## UI polish update – lead-designer review
- Added: nothing
- Edited: `src/styles.css`, `src/components/Shell.jsx`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: none. No database change.
- What changed: wider working area (72rem); monogram tile on the top bar and login; dashboard modules as a card grid; 44 px minimum height for buttons and fields; clearer table headers with light zebra rows; page-title underline; panel heading rule; footer with the school name. Full list and the work still to do: blueprint section 10.9.
- Tested: the app builds and `npm test` passes (15 tests). The screens were not viewed in a browser; please check them on a desktop and a phone, in English and Amharic, before relying on them.

## Step 5 update – Teachers edit the mark structure of their own subject
- Added: `supabase/migrations/009_step5_teacher_structures.sql`
- Edited: `src/lib/roles.js`, `src/pages/marks/StructuresPage.jsx`, `src/pages/marks/StructureEditor.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `009_step5_teacher_structures.sql` (once, after 001-008).
- What changed:
  - **Teachers** now see the **Structures** tab and can create and edit the structure (groups, assessments, maximums, final exam, formula, rounding) of the subjects they are assigned to, for the grade (and stream) they teach. Teachers of different sections of the same subject and grade share one structure; the editor says so.
  - **Test assessments are allowed.** An assessment without marks can be changed or deleted freely. When marks exist, saving shows a confirmation that states how many marks and students are affected ("12 marks of 12 students will be deleted", "The results of 40 students will be recalculated") and nothing changes until the teacher confirms. Deleting a whole structure that has marks asks the same way. The counts include every section, not only the teacher's own.
  - **Blocked cases:** a section that is finalized (any section the shared structure covers), a locked semester and a closed year cannot be changed by a teacher; the editor shows the reason. Only the director, vice director and system admin can reopen first. A maximum still cannot go below a mark already entered.
  - **Database:** new `structure_edit_status` (one rule for who may change a structure), new write rules on the three structure tables, `save_assessment_structure` replaced (accepts an assigned teacher; refuses to delete marks without confirmation), new `delete_assessment_structure` and `structure_mark_counts`. Every save writes an audit line with the person's name and the number of marks deleted.
  - **Unchanged:** unit leaders and registrars cannot edit structures; copying structures and the school settings (pass mark, rounding) stay with the system admin, director and vice director.
- After running: sign in as a teacher who is assigned to a subject, open **Marks > Structures**, set up a structure, enter a test mark, then remove that assessment and check the confirmation message.
- Tested: the SQL was run in order 001 to 009 on a local PostgreSQL and checked as a teacher, a second teacher, a unit leader and the system admin (assigned and unassigned subject, direct table writes, shared structure across two sections, finalized, locked semester, closed year, deletion with and without confirmation, audit lines). The app builds and `npm test` passes. The screens were not clicked through in a browser; test a real save on your Supabase first.

## Step 5 – Marks: configurable structures per semester, entry, results
- Added: `supabase/migrations/008_step5_marks.sql`, `src/lib/marksEngine.js`, `src/lib/marksData.js`, `tests/marksEngine.test.js`, `src/pages/marks/` (MarksLayout, MarksParts, EntryPage, ResultsPage, StructuresPage, StructureEditor)
- Edited: `src/App.jsx`, `src/components/Shell.jsx`, `src/pages/DashboardPage.jsx`, `src/lib/roles.js`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `package.json`, `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `008_step5_marks.sql` (once, after 001-007). It stops with a message if the old `marks` or `assessment_types` tables already contain rows.
- What changed:
  - **Two semesters, each with a final exam.** Every mark structure belongs to one semester of a subject and grade (optionally one stream) and must include a final-exam assessment. The yearly average is the mean of the two semester results (as percents).
  - **Structures:** groups (code, convert-to, multiplier) with assessments (raw maximum). Groups must add up to the final maximum, or a custom formula (`+ - * /`, brackets, MIN, MAX, group codes and `CODE_RAW`) is used. Rounding once at the end, half up. Presets, copy to other subjects or the other semester, copy a whole year.
  - **Marks entry grid:** type and leave the cell to save; marks above the maximum are refused; clearing a cell removes the mark; live totals; finalize and reopen per section, subject and semester.
  - **Results:** per subject (semester 1, semester 2, yearly average, pass or fail) and an all-subjects view. Missing marks are never counted as zero.
  - **Database rules:** teachers only for their own subject and section; closed years read-only; a maximum cannot be lowered below an entered mark; school settings `pass_mark` (50) and `yearly_rounding_places` (1).
- After running: set up one structure for one subject, enter a few marks as a teacher, and check the result. `npm test` runs the calculation tests.
- Known limits: the pass mark of 50 percent is a default still to be confirmed; browser checks were done against a mock backend, so test a real save on your Supabase first; no report cards or printing yet (later step).

## Step 4 – Students: registration, enrollment, section allocation, import
- Added: `supabase/migrations/007_step4_students.sql`, `src/lib/studentCode.js`, `src/lib/studentForm.js`, `src/lib/age.js`, `src/lib/allocation.js`, `src/lib/importer.js`, `src/lib/sectionNames.js`, `src/components/EcDatePicker.jsx`, `src/pages/students/` (StudentsLayout, StudentListPage, RegisterPage, StudentParts, StudentProfilePage, ImportPage, AllocationPage)
- Edited: `src/App.jsx`, `src/components/Shell.jsx`, `src/pages/DashboardPage.jsx`, `src/lib/ethiopian.js`, `src/lib/roles.js`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `package.json`, `package-lock.json`, `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `007_step4_students.sql` (once, after 001-006). Then run `npm install` (a new library, `read-excel-file`, reads .xlsx files).
- What changed:
  - **Student ID** like `HMM-2019-7QK4M-X`: random, with a check character; generated by the database; cannot be changed.
  - **Registration** in six steps with review; saves the student, guardians and enrollment together or not at all (`register_student`). Required fields and entry rules are enforced in the database. Date of birth is entered in the Ethiopian calendar.
  - **Warnings that never block:** possible duplicate student, unusual age for the grade (limits in `school_settings` key `age_limits`).
  - **Student list** (search by name or ID, filters, pages of 50, cards on phones) and **student profile** (personal data, guardians, documents, yearly enrollment history, section moves, status change).
  - **Enrollment rules in the database:** one enrollment per student per year; Grades 9-10 no stream, Grades 11-12 need a stream; section must match year, grade and stream; optional section capacity is enforced; the director and vice director can change a stream only (`change_student_stream`).
  - **Section allocation board:** propose, review, move (drag or menu), approve; new sections are created only if used; all-or-nothing save (`apply_section_allocation`).
  - **Import** of existing students (Grades 9-12) from CSV or .xlsx with preview, per-row all-or-nothing saving (`import_students`) and a results file with the new IDs.
- After running: register one test student, open the profile, and try the allocation board with a few students before importing real data.
- Known limits: no photo upload (later); the enrollment history is a table, not a timeline; a section capacity of zero is not allowed, leave it empty for no limit.

## Blueprint sync for Steps 1-3 (before Step 4)
- Added: `supabase/migrations/006_blueprint_sync.sql`
- Edited: `src/pages/structure/SubjectsPage.jsx`, `src/pages/structure/SectionsPage.jsx`, `src/pages/staff/AssignmentsPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `006_blueprint_sync.sql` (once, after 001-005)
- What changed:
  - Subject lists per grade and stream are now **per academic year** (new column `grade_subjects.academic_year_id`). Existing lists are kept and copied to every existing year. The Subjects screen has a year picker and "Copy subject lists from another year"; closed years are read-only. The Teacher assignments screen uses the list of the selected year.
  - Draft subjects reconciled with blueprint 4.5: Citizenship Education, Health and Physical Education (HPE), Information Technology (IT), Agriculture added; Business and Technical Drawing switched off (not deleted; kept linked only if a teacher is already assigned to them).
  - Starting subject structure loaded for the current year (without the conditional HPE/Agriculture choices for Grades 11 and 12; periods per week left empty to fill in).
  - Sections: no fixed maximum (the 1 to 12 limit is removed; names continue A to Z, then AA, AB...), capacity is optional with no default of 50, and the Homeroom column now shows the real homeroom teacher instead of "Set in step 3".
  - The absence threshold (5 per semester) is stored in `school_settings` as `absence_threshold`; it is used in Step 6.
  - The old note calling the subject list a draft is replaced by a short explanation.
- After running: open **Structure > Subjects** and check the names and periods for each grade and stream.

## UI foundation (before Step 4)
- Added: nothing
- Edited: `src/styles.css`, `src/components/Shell.jsx`, `src/components/Protected.jsx`, `src/lib/ui.jsx`, `src/pages/DashboardPage.jsx`, `src/pages/LoginPage.jsx`, `src/pages/structure/` (YearsPage, CalendarPage, SubjectsPage, SectionsPage), `src/pages/staff/` (StaffListPage, StaffFormPage, DepartmentsPage, AssignmentsPage), `index.html`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: nothing
- What changed: new working color palette and animations from blueprint section 10; no database, login or logic changes. Pages only swap the plain "Loading..." line for the new `Loading` placeholder.

## Step 3 – Staff, accounts, assignments, homeroom
- Added: `supabase/migrations/005_step3_staff.sql`, `src/pages/staff/` (StaffLayout, StaffListPage, StaffFormPage, AssignmentsPage, DepartmentsPage)
- Edited: `src/App.jsx`, `src/lib/roles.js`, `src/lib/ui.jsx`, `src/components/Shell.jsx`, `src/pages/DashboardPage.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `README.md`, `docs/BLUEPRINT.md`, `docs/CHANGELOG.md`
- Delete: nothing
- Run SQL: `005_step3_staff.sql` (once, after 001-004)

## Update 3 – Working rules
- Added: `docs/CHANGELOG.md`
- Edited: `docs/BLUEPRINT.md` (added section 9, "Working rules")
- Delete: nothing
- Run SQL: nothing

## Step 2 – School structure
- Added: `supabase/migrations/004_step2_structure.sql`, `src/lib/ethiopian.js`, `src/lib/roles.js`, `src/lib/ui.jsx`, `src/components/EcDate.jsx`, `src/components/Shell.jsx`, `src/components/Protected.jsx`, `src/pages/structure/` (StructureLayout, YearsPage, CalendarPage, SubjectsPage, SectionsPage)
- Edited: `src/App.jsx`, `src/pages/DashboardPage.jsx`, `src/lib/AuthContext.jsx`, `src/i18n/en.js`, `src/i18n/am.js`, `src/styles.css`, `README.md`, `docs/BLUEPRINT.md`
- Delete: nothing
- Run SQL: `004_step2_structure.sql`

## Step 1 – Database and security
- Added: `supabase/migrations/001_core_schema.sql`, `002_security_policies.sql`, `003_seed_data.sql`
- Run SQL: 001, then 002, then 003

## Step 0 – Skeleton
- Added: the project skeleton (app, login, English/Amharic switch), `README.md`, `docs/BLUEPRINT.md`
