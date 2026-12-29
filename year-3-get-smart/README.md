# Year 3 Get Smart

An interactive Year 3 English website. Ten weeks, one chapter each week, one text each day.

| Day | Text | Activity |
|---|---|---|
| Monday | Read, listen and answer | Vocabulary riddles (English, Chinese, Bahasa Melayu) |
| Tuesday | Read, listen and answer | Spell the words |
| Wednesday | Read, listen and answer | Arrange words, then choose and order sentences |
| Thursday | Read, listen and answer | Answer an email with three questions |
| Friday | Read, listen and answer | Write an email from a poster, flyer, brochure, menu, invitation or advertisement |

Pupils see the answers after they finish. Every text, word, riddle and email answer has a British English voice.

The topics follow the ten modules of the Year 3 book. The texts, questions and riddles are original, and no pages or pictures from the book are used. The emails follow the style of UASA English practice papers: Part 6 (30 to 50 words) and Part 7 (60 to 80 words). UASA is for Years 4 to 6, so this is early practice, and it is not an official paper.

## 1. Put the website online

1. In your repository, click **Add file**, then **Upload files**.
2. Unzip the website on your computer. Open the folder, select everything inside it and drag it onto the page. `index.html` must be at the top, not inside another folder.
3. Wait until all the files are listed, then click **Commit changes**.
4. Open **Settings**, then **Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then the branch **main** and the folder **/ (root)**. Click **Save**.
5. Wait up to 10 minutes. The address is `https://YOUR-GITHUB-NAME.github.io/year-3-get-smart/`.

The lessons work straight away. Until you do part 2, scores stay on each pupil's own device and nobody can log in.

## 2. Turn on the database (free)

This gives you teacher accounts, pupil logins and progress that follows the pupil to any device. One person does this once.

1. Go to <https://console.firebase.google.com> and create a project. You do not need Google Analytics. Stay on the free **Spark** plan.
2. Open **Authentication**, press **Get started**, choose **Email/Password** and turn it on.
3. Open **Firestore Database** and create a database in **production mode**. Choose a location near you, such as Singapore. The location cannot be changed later.
4. In Firestore, open **Rules**. Delete what is there, paste everything from [`firestore.rules`](firestore.rules) and press **Publish**. Do not skip this step, because the rules keep pupils' data private.
5. On the project overview page, add a **Web app**. Firebase shows you a `firebaseConfig` block.
6. Open [`js/config.js`](js/config.js) on GitHub, press the pencil and replace `null` with your block, like this:

   ```js
   export const firebaseConfig = {
     apiKey: "...",
     authDomain: "...",
     projectId: "...",
     appId: "..."
   };
   ```
7. Commit the change. After a few minutes, **Log in** works on the website.

The `firebaseConfig` values are not passwords and are meant to be public. The rules protect the data.

## For teachers

- Open **Log in**, then **New teacher account**. Any number of teachers can join, and each one sees only their own classes.
- Make a class and paste the pupils' names, one on each line. The site makes a username and a PIN for each pupil, and you can print them as cards.
- Pupils do not need an email address. Use first names or nicknames only.
- Firebase allows 100 new accounts an hour from one internet connection. If several classes join at once, add some of them later.
- Choose a pupil's name to see scores for each week, their emails and their notebook.
- Removing a pupil deletes the scores, words and emails. The empty login stays in Firebase under **Authentication**, where you can delete it too.
- The email score is partly the pupil's own check. The site checks the greeting, the closing, the word count, capital letters and full stops. The pupil ticks the three points. Please read the emails yourself for grammar.
- Ask your school what permission it needs before you store pupils' names and work online.

## Change a lesson

1. Edit `tools/lessons-1-5.txt` or `tools/lessons-6-10.txt`.
2. Run `python3 tools/build_content.py`. It checks the lessons and tells you what is wrong.
3. Run `python tools/make_audio.py kokoro-v1.0.onnx voices-v1.0.bin` to record new sentences. It needs `kokoro-onnx` and `ffmpeg`. The first run records every clip again and can take half an hour. Without a recording, the browser's own British voice reads the sentence.

## Thanks

Voice: Kokoro-82M (Apache 2.0). Letters: Andika and Baloo 2 (SIL Open Font License). Database code: Firebase JavaScript SDK (Apache 2.0).
