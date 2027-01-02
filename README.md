# Internship Tracker

### Which internship did I apply to, and on which day?

You sent forty applications, a company calls, and you no longer know which offer it was. Internship Tracker remembers it: the company, the role, the day, the CV you sent and the answer.

English | [Français](README.fr.md)

<img src="docs/page.png" width="100%" alt="The page of Internship Tracker: a calendar where each day shows how many applications were sent, with the list of the chosen day beside it.">

<sub>The companies in this picture are invented.</sub>

## Start

You need [Node.js](https://nodejs.org) 18 or later and [Git](https://git-scm.com). Install the command once:

```
npm install --global --allow-git=root github:Marouane-elfadli/internship-tracker
```

Then open your page:

```
internship-tracker
```

Click a day to see what you sent that day. Add an application, change a status, search a company. The page is in English and French.

<sub>npm 12 refuses packages that come from Git unless you allow them. That is what `--allow-git=root` is for.</sub>

## Or stay in the terminal

```
internship-tracker add "Paper Moon" "Data Engineer"
internship-tracker on 23/12/2026
internship-tracker when "Blue Lantern Studio"
```

The last one answers, with an invented list:

```
  Friday 30 October 2026 (62 days ago)
     Blue Lantern Studio: Web Developer Intern
     refused, Casablanca, CV: cv-web-fr.pdf
     https://example.com/jobs/101
     They wanted someone for 12 months

  Wednesday 23 December 2026 (8 days ago)
     Blue Lantern Studio: Data Engineer Intern
     sent, Casablanca, CV: cv-data-fr.pdf
     https://example.com/jobs/136
     New offer, new team
```

| Command | What it answers |
|---|---|
| `on <day>` | What did I apply to on that day? |
| `when <company>` | On which day did I apply there, and for which role? |
| `add "Company" "Role"` | Saves today's application. If you already applied, it stops and gives you the day. |
| `status <company> interview` | Saves an answer |
| `due` | Who should I follow up with? After 8 days without an answer, or `--days N` |
| `list`, `stats` | Everything, by status, days or words, and the totals |
| `import old-list.csv` | Brings in the list you already have, from Excel or Google Sheets, in French or English. It names every line that it leaves out because you already have it. |
| `export --ics` | Puts the follow-ups to come in your calendar |
| `mail my-mail.mbox` | Which applications are in my mail and not in my list? |
| `undo` | Cancels the last change. If you edited the file yourself since, it stops and shows what would go. `--force` does it anyway. |

A day can be `today`, `yesterday`, `2026-12-23`, `23/12/2026` (the day first), `"23 December"`, `hier` or `"23 décembre"`. `--help` shows every option.

The statuses are found, prepared, approved, sent, answered, interview, refused, accepted and skipped. When an offer that you had only found becomes "sent", its day becomes the day you sent it. In the Edit form of the page, the day you see is the day that is saved.

## Find your applications in your mail

The emails you sent and the confirmations you received say where you applied. Internship Tracker reads them and shows guesses, each one marked "sure" or "maybe", with the reason. **Nothing enters your list before you accept it.**

- **With Claude Code**, say "check my Gmail". Claude searches the emails about your applications and only reads them. Their text then goes to Claude.
- **On your computer only**: download your mail with [Google Takeout](https://takeout.google.com) (choose Mail only), unzip it, then run `internship-tracker mail my-mail.mbox`.

Check the guesses on the page, or with `mail --accept 1,3-5` and `mail --dismiss 2`. `mail --accept sure`, or the button on the page, adds all the sure applications at once. It never accepts an answer (interview, refused, accepted) and never changes a line of your list: those you check one by one. The tool never asks for your Gmail password, and it does not keep the text of your emails.

## Use it with Claude Code

```
claude plugin install internship-tracker --marketplace Marouane-elfadli/internship-tracker
```

Then speak normally: "I applied to Blue Lantern today", "What did I apply to on 23 December?", "Who should I follow up with?"

## Your list is a simple file

It is a CSV file that you can open in Excel or LibreOffice, at `internships/applications.csv` in your home folder. (If your Excel puts everything in one column, open the file with Data > From Text/CSV.) Another place works too: `--file my-list.csv`, or the variable `INTERNSHIP_FILE`.

```
date,company,role,location,link,score,status,cv_used,note
```

- A change touches one line. The other lines, your own columns and your own words stay exactly as they were.
- The version before the last change is kept beside it, in `applications.csv.bak`. The small file `applications.csv.sha256` lets `undo` see that you edited the list yourself since.
- Close the file in Excel before you add something: Excel blocks it while it is open.

[Internship Hunter](https://github.com/Marouane-elfadli/internship-hunter) finds offers and saves them in the same file. Each tool also works alone.

## Privacy

Everything stays on your computer: no account, no upload, no AI in the command. One exception, only if you ask for it: when you tell Claude to check your Gmail, Claude reads those emails. It never applies or writes to a company for you. The page is only for your computer, and it stops when you press Ctrl+C. While it is open, another person logged in to the same computer could open it too.

## What it cannot do

- It does not watch your mailbox: it reads your mail only when you ask, and it does not read your LinkedIn account.
- Guesses from your mail can be wrong or incomplete. The rules know French and English.
- It does not know that you followed up: an application stays in `due` until its status changes.
- There is no delete. Use `undo` just after a mistake, or the status `skipped`.
- A day that cannot be read, such as "mid December", is shown as it is written and is in no calendar.

## Contributing

The code is plain Node.js with no dependency:

```
git clone https://github.com/Marouane-elfadli/internship-tracker
cd internship-tracker
node --test
node tests/make-demo.cjs ../demo
node skills/internship-tracker/scripts/internship-tracker.cjs --file ../demo/applications.csv
```

Something wrong or missing? [Open an issue](https://github.com/Marouane-elfadli/internship-tracker/issues), without your real list in it.

## Licence

[MIT](LICENSE)
