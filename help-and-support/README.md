# Help & Support — student issues and real-world cases

This folder is the shared place for TaxPractice learners to report problems, add mistakes, and share real-world tax situations.

**TRAINING ONLY.** Do not upload real client names, PAN, Aadhaar, bank details, invoices, or private documents. Use dummy values and anonymised facts.

## How to add a ticket or case

1. Open the TaxPractice website and go to **Help & Support**.
2. Press **New Ticket**.
3. Choose the type: **Issue or mistake**, **Real-world case to add**, or **Suggestion or improvement**.
4. Fill the subject, category, situation, and how it was solved or what you expect. Add legal terms as tags.
5. Press **Save and download TXT**. The site saves the ticket in the browser and downloads a file named like:
   `issue-TK-0001-gst-wrong-gstin.txt`
6. Upload that TXT file to this `help-and-support` folder in the TaxPractice GitHub repository.
7. To add the case to the shared Excel-compatible sheet, open **Help & Support** and press **Download all tickets (CSV)**. Upload the CSV file as `issues-log.csv` or send it to the maintainer to merge.

The website is offline and cannot write directly to GitHub. The download-and-upload step is needed because GitHub Pages cannot save files from a browser into the repository.

## Copy, bundle and issue templates

- **Copy TXT:** open a saved ticket from **Your tickets and contributions** with **View**, then press **Copy TXT** to copy the same contribution text to the clipboard. Paste it into a new GitHub issue if you prefer not to upload a file.
- **Contribution bundle:** press **Download contribution bundle (JSON)** on Help & Support to get one file containing the CSV and every ticket TXT with file names and upload instructions. Attach the bundle or its individual files to a GitHub issue or pull request.
- **Issue templates:** the repository's `.github/ISSUE_TEMPLATE/` folder has forms for **Add a real-world case or correction** and **Report a website problem or suggestion**. They ask for the same anonymised details as a ticket. Never include real client names, PAN, Aadhaar, bank details, phone numbers or private documents.

## Files in this folder

- `README.md` — this guide.
- `issues-log.csv` — shared Excel-compatible issue and case register. One row per ticket.
- `submission-template.txt` — blank text template if you want to write a case by hand.
- `.github/ISSUE_TEMPLATE/` (in the repository root) — GitHub issue forms for case contributions and website problems.

## CSV columns

| Column | What to write |
| --- | --- |
| ticket_no | Site ticket number, e.g. TK-0001 |
| date | Date saved, YYYY-MM-DD |
| student | Display name of the student (no private ID needed) |
| kind | Issue or mistake / Real-world case to add / Suggestion or improvement |
| category | GST and returns, Income Tax, TDS, MSME, Private limited company, Website, etc. |
| priority | Low / Normal / High / Urgent |
| status | Open / Solved / Unsolved |
| department | Support area, e.g. Accounts and GST or Learning content |
| subject | Short title |
| situation | What went wrong or the real-world situation |
| solution_or_expected | How it was solved, current position if unsolved, or what you expect |
| tags | Legal terms or keywords, comma separated |
| suggested_file | help-and-support/issue-TK-0001-short-title.txt |

## Review flow

- Open and Unsolved cases stay in the sheet until another student or the maintainer adds a solution.
- When a case is solved, update its status to Solved and add the steps and legal terms in `solution_or_expected` and `tags`.
- Verified study cases can later be added to the Right to Know page as anonymised learning notes.
- Always verify the current Act, Rules and notifications before acting on a real matter.
