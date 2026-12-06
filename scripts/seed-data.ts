/* Built-in curriculum and passage library. Edit freely; re-running the seed only adds missing items. */

export interface SeedLesson {
  slug: string;
  title: string;
  level: "beginner" | "intermediate" | "advanced";
  layout: string;
  instructions: string;
  focus_keys?: string;
  min_accuracy?: number;
  min_wpm?: number;
  stop_on_error?: boolean;
  auto_indent?: boolean;
  exercises: string[];
}

const EN = "en-qwerty";

export const LESSONS: SeedLesson[] = [
  // ───────────── English: Beginner ─────────────
  {
    slug: "en-intro-keyboard", title: "Lesson 1: Introduction to Keyboard", level: "beginner", layout: EN, stop_on_error: true, min_accuracy: 80,
    focus_keys: "f j d k s l a ;",
    instructions: `Welcome to touch typing! Touch typists type without looking at the keyboard by giving every key to one finger.
- **Posture:** sit straight, feet flat, wrists relaxed and slightly raised, screen at eye level.
- **Home row:** rest your left fingers on **A S D F** and right fingers on **J K L ;**. Thumbs rest on the **Spacebar**.
- **Find F and J without looking:** they have small raised bumps.
- Each finger has its own colour on the on-screen keyboard. The highlighted key shows what to press next and the hand diagram shows which finger to use.
- In this lesson a wrong key does not move forward: press the correct key to continue.`,
    exercises: ["f j f j ff jj fj jf fj jf f j", "d k d k dd kk dk kd dk kd d k", "s l s l ss ll sl ls sl ls s l", "a ; a ; aa ;; a; ;a a; ;a a ;", "f j d k s l a ; fj dk sl a;"],
  },
  {
    slug: "en-home-row-asdf", title: "Lesson 2: Home Row – ASDF JKL;", level: "beginner", layout: EN, stop_on_error: true, min_accuracy: 85, focus_keys: "a s d f j k l ;",
    instructions: `Keep all eight fingers on the home row. After each key press, return the finger to its home key.
- Left hand: **A** (little), **S** (ring), **D** (middle), **F** (index).
- Right hand: **J** (index), **K** (middle), **L** (ring), **;** (little).
- Press the Spacebar with your thumb. Type slowly and evenly; accuracy matters more than speed.`,
    exercises: ["asdf jkl; asdf jkl; asdf jkl;", "aa ss dd ff jj kk ll ;; asdf ;lkj", "fdsa jkl; fdsa jkl; afjd skl;", "sad dad fad lad ask flask all fall", "add a salad; ask all lads; dad falls"],
  },
  {
    slug: "en-home-row-practice", title: "Lesson 3: Home Row Practice", level: "beginner", layout: EN, min_accuracy: 88, focus_keys: "g h",
    instructions: `Now add **G** (left index reaches right) and **H** (right index reaches left). Your index fingers each cover two columns.
- Reach for G and H, then return to F and J immediately.`,
    exercises: ["fg hj fgh jhg gh hg fgf jhj", "dash gash hall lash flag glad", "a sad lad has a glass flask", "half a salad; ask dad; all glad", "dad had a flash; a lass had a sash"],
  },
  {
    slug: "en-upper-row", title: "Lesson 4: Upper Row Practice", level: "beginner", layout: EN, min_accuracy: 88, focus_keys: "q w e r t y u i o p",
    instructions: `The upper row is reached by moving fingers **up and slightly left**, then returning to the home row.
- Left: Q (little), W (ring), E (middle), R and T (index).
- Right: Y and U (index), I (middle), O (ring), P (little).`,
    exercises: ["frf juj ded kik sws lol aqa ;p;", "ftf jyj rt yu ew io qw op", "we are your quite tree power", "type your report; we quote it", "the writer wrote two poetry reports"],
  },
  {
    slug: "en-lower-row", title: "Lesson 5: Lower Row Practice", level: "beginner", layout: EN, min_accuracy: 88, focus_keys: "z x c v b n m , . /",
    instructions: `The bottom row is reached by moving fingers **down and slightly right**.
- Left: Z (little), X (ring), C (middle), V and B (index).
- Right: N and M (index), comma (middle), period (ring), slash (little).`,
    exercises: ["fvf jmj dcd k,k sxs l.l aza ;/;", "fbf jnj vb nm cv m, xz ./", "zinc oxen ban cab van mix", "a calm man can carry a box.", "zebras and cows move in the vast dunes."],
  },
  {
    slug: "en-spacebar", title: "Lesson 6: Spacebar Practice", level: "beginner", layout: EN, min_accuracy: 90, focus_keys: "space",
    instructions: `Strike the Spacebar with the thumb of the hand that did **not** type the last letter. Keep the rhythm steady: a space is a key like any other.`,
    exercises: ["a s d f j k l ; a s d f j k l ;", "as df jk l; as df jk l; as df", "a an and a sad lad a fall", "it is a big day for us all", "we can do it if we try it now"],
  },
  {
    slug: "en-capital-letters", title: "Lesson 7: Capital Letters", level: "beginner", layout: EN, min_accuracy: 88, focus_keys: "shift",
    instructions: `For a capital letter, hold **Shift with the opposite hand**, press the letter, then release both.
- Letter typed by the left hand → use **Right Shift**.
- Letter typed by the right hand → use **Left Shift**.
The app checks which Shift you used and tells you when it is the wrong one.`,
    exercises: ["Aa Ss Dd Ff Jj Kk Ll Gg Hh", "Ram Sita Delhi Mumbai India Kerala", "The Sun Is Bright Today", "Mr. Kumar Met Ms. Joshi In Pune.", "Gandhi Jayanti Is On October Second."],
  },
  {
    slug: "en-basic-words", title: "Lesson 8: Basic Words", level: "beginner", layout: EN, min_accuracy: 90, min_wpm: 8,
    instructions: `Type whole words smoothly. Try to "think in words" rather than individual letters, and keep your eyes on the screen.`,
    exercises: ["the and for you are was not but", "with have this from they will one", "time year people way day man thing", "the man and his dog went for a walk", "she said that they would come back today"],
  },
  // ───────────── English: Intermediate ─────────────
  {
    slug: "en-common-words", title: "Common English Words", level: "intermediate", layout: EN, min_accuracy: 92, min_wpm: 15,
    instructions: `The 200 most common English words make up about half of everything we write. Mastering them gives a big speed boost.`,
    exercises: [
      "about after again also always another because before between both",
      "could country different during every example family follow found great",
      "house important large little never number often other people place",
      "right school should small something sometimes still thought through together",
      "under until water where which while without world would years",
    ],
  },
  {
    slug: "en-word-combinations", title: "Word Combinations", level: "intermediate", layout: EN, min_accuracy: 92, min_wpm: 15,
    instructions: `Common word pairs and phrases train your fingers to flow across word boundaries without pausing at the space.`,
    exercises: ["of the in the to be it is for the on the at the", "as well as in order to at the same time", "on the other hand as soon as possible", "in addition to with regard to as a result of", "thank you very much for your kind support"],
  },
  {
    slug: "en-sentence-practice", title: "Sentence Practice", level: "intermediate", layout: EN, min_accuracy: 93, min_wpm: 18,
    instructions: `Full sentences combine capitals, words and punctuation. Keep a steady rhythm and do not stop after mistakes in timed tests.`,
    exercises: [
      "The quick brown fox jumps over the lazy dog.",
      "Practice makes a typist fast and accurate.",
      "Please submit your report before the end of the week.",
      "A good typist uses all ten fingers without looking down.",
      "The results of the examination will be announced next week.",
    ],
  },
  {
    slug: "en-paragraph-practice", title: "Paragraph Practice", level: "intermediate", layout: EN, min_accuracy: 93, min_wpm: 20,
    instructions: `Paragraphs build stamina. Sit comfortably, breathe normally and keep your shoulders relaxed.`,
    exercises: [
      "Typing is one of the most useful skills in the modern world. Whether you are a student, an office worker or a programmer, the ability to type quickly and accurately saves hours every week. Like any skill, it improves with regular practice.",
      "A healthy routine includes good food, enough sleep and regular exercise. Small habits, repeated every day, have a greater effect than occasional big efforts. Start with something simple and build on it slowly.",
    ],
  },
  {
    slug: "en-number-typing", title: "Number Typing", level: "intermediate", layout: EN, min_accuracy: 90, focus_keys: "1 2 3 4 5 6 7 8 9 0",
    instructions: `Numbers are typed with the same fingers as the letters below them: 1 (left little) up to 5 (left index); 6 and 7 (right index), 8 (middle), 9 (ring), 0 (little).
For long lists of numbers, the numeric keypad (right hand, index on 4, middle on 5, ring on 6) is faster.`,
    exercises: ["1 2 3 4 5 6 7 8 9 0", "10 20 30 40 50 60 70 80 90 100", "1947 2024 365 12 31 1000 2500", "Call 98765 43210 before 5:30 pm.", "Invoice 4521 dated 15/08/2025 for 12,450 rupees."],
  },
  {
    slug: "en-special-characters", title: "Special Characters", level: "intermediate", layout: EN, min_accuracy: 88,
    instructions: `Most symbols need Shift. Use the opposite-hand Shift, exactly as for capitals.`,
    exercises: ["! @ # $ % ^ & * ( ) _ +", "email@example.com #tag $100 50% A&B", "(a + b) * c = d; x != y", "[list] {object} <tag> a|b c\\d", "Price: $49.99 (save 20%) - offer #7!"],
  },
  {
    slug: "en-punctuation", title: "Punctuation Practice", level: "intermediate", layout: EN, min_accuracy: 92,
    instructions: `Correct punctuation is essential in professional writing. Type exactly what you see, including quotation marks and apostrophes.`,
    exercises: ["Yes, no, maybe. Stop; wait: go!", "Hello! How are you? I'm fine, thanks.", "\"Come here,\" she said; then she left.", "Note: bring pens, pads, files and clips.", "It's Ravi's book, isn't it? Yes - it is."],
  },
  // ───────────── English: Advanced ─────────────
  {
    slug: "en-long-paragraphs", title: "Long Paragraphs", level: "advanced", layout: EN, min_accuracy: 94, min_wpm: 25,
    instructions: `Long passages simulate real typing examinations. Maintain accuracy as you tire: slow down slightly rather than making errors.`,
    exercises: [
      "The history of writing machines goes back more than two hundred years. Early typewriters were heavy, slow and expensive, and only a few offices could afford them. By the end of the nineteenth century, however, the arrangement of keys that we now call QWERTY had become standard, and typing schools opened in cities around the world. Today the same layout is found on every computer keyboard, and touch typing remains one of the most valuable skills a person can learn.",
      "Good health depends on many factors, some of which we can control and some of which we cannot. We cannot choose our genes or the air of the city we were born in, but we can decide what we eat, how much we move and how well we sleep. Doctors agree that a balanced diet, regular physical activity and enough rest protect us from many common diseases. These choices are simple to describe but difficult to practise every day, which is why support from family and friends matters so much.",
    ],
  },
  {
    slug: "en-business-letters", title: "Business Letters", level: "advanced", layout: EN, min_accuracy: 94, min_wpm: 20,
    instructions: `Business letters use line breaks: press **Enter** where the text shows ↵. Keep the format exact.`,
    exercises: [
      "The Manager\nState Bank of India\nMain Branch, Bhopal\n\nSubject: Request for a new cheque book\n\nDear Sir,\nI hold a savings account with your branch. Kindly issue me a new cheque book of fifty leaves at the earliest.\n\nYours faithfully,\nAnil Sharma",
      "Dear Ms. Verma,\nThank you for your order dated 12 March. We are pleased to confirm that the goods will be dispatched within five working days. An invoice is enclosed for your records.\nPlease contact us if you need any further information.\n\nWith kind regards,\nSales Department",
    ],
  },
  {
    slug: "en-office-documents", title: "Office Documents", level: "advanced", layout: EN, min_accuracy: 94, min_wpm: 22,
    instructions: `Office notices, memos and minutes combine headings, numbers and punctuation. Type every line exactly.`,
    exercises: [
      "NOTICE\nAll staff are informed that the office will remain closed on 15 August on account of Independence Day. Work will resume on 16 August at 9:30 am.\nBy order,\nAdministrative Officer",
      "MEMORANDUM\nTo: All Department Heads\nFrom: Human Resources\nDate: 2 April\nSubject: Annual appraisal\nPlease submit the completed appraisal forms of your team members by 30 April. Late submissions will not be considered for this cycle.",
      "Minutes of the meeting held on 5 May\n1. The budget for the next quarter was approved.\n2. The IT team will upgrade all computers by June.\n3. The next meeting will be held on 2 June at 11:00 am.",
    ],
  },
  {
    slug: "en-programming", title: "Programming Typing", level: "advanced", layout: EN, min_accuracy: 92, auto_indent: true,
    instructions: `Programmers type many symbols: brackets, braces, operators and quotes. Indentation after Enter is filled in automatically in this lesson.`,
    exercises: [
      "function add(a, b) {\n  return a + b;\n}\nconsole.log(add(2, 3));",
      "for (let i = 0; i < 10; i++) {\n  if (i % 2 === 0) {\n    total += i;\n  }\n}",
      "def greet(name):\n    message = f\"Hello, {name}!\"\n    return message\n\nprint(greet(\"World\"))",
      "SELECT name, email FROM users\nWHERE role = 'student' AND is_active = 1\nORDER BY name ASC;",
    ],
  },
  {
    slug: "en-accuracy-training", title: "Accuracy Training", level: "advanced", layout: EN, min_accuracy: 98,
    instructions: `This lesson requires **98% accuracy** to pass. The words are chosen to be easily confused. Slow down and type precisely.`,
    exercises: ["their there they're then than", "affect effect accept except advice advise", "quiet quite quit lose loose loss", "principal principle stationary stationery", "complement compliment desert dessert"],
  },
  {
    slug: "en-speed-training", title: "Speed Training", level: "advanced", layout: EN, min_accuracy: 90, min_wpm: 35,
    instructions: `Push your speed with short, frequent words. Target: **35 net WPM**. Keep moving: do not stop to look at the keyboard.`,
    exercises: [
      "it is a way to go and see what we can do for them now",
      "he and she had to go to the shop to get some food for all of us",
      "we will be there at the end of the day if we can get a car",
      "you can do it if you try and keep at it day by day",
    ],
  },

  // ───────────── Hindi: Mangal (Unicode InScript) ─────────────
  {
    slug: "hi-inscript-home", title: "Mangal InScript: Home Row", level: "beginner", layout: "hi-inscript", min_accuracy: 85, stop_on_error: true,
    instructions: `InScript (Mangal) is the Government of India standard Hindi layout. Each key types one Unicode character in **spoken order**: consonant first, then the matra.
- Home row (left to right): ो े ् ि ु | प र क त च ट
- Example: कि = क (K key) then ि (F key).
- Your system keyboard can stay on English: the app converts keys to Hindi itself.`,
    exercises: ["क त क त कक तत कत तक", "प र प र पर रप कर तर", "कि कु के को ति तु ते तो", "पिता चुप टिप कुछ", "रोटी चोटी पेट टोपी"],
  },
  {
    slug: "hi-inscript-top", title: "Mangal InScript: Upper Row", level: "beginner", layout: "hi-inscript", min_accuracy: 85,
    instructions: `The upper row has the long matras on the left (ौ ै ा ी ू) and consonants on the right (ब ह ग द ज ड).
- With Shift you get the full vowels (औ ऐ आ ई ऊ) and aspirated consonants (भ ङ घ ध झ ढ).`,
    exercises: ["बा बी बू बै बौ", "हाथ गद दाग जग", "बहादुर गाजर दूध", "भाई घर धन झंडा", "आज जीत हुई"],
  },
  {
    slug: "hi-inscript-bottom", title: "Mangal InScript: Lower Row", level: "beginner", layout: "hi-inscript", min_accuracy: 85,
    instructions: `Lower row: ॆ ं म न व ल स , . य. With Shift: ण ळ श ष । (purna viram is Shift + .).`,
    exercises: ["मन वन सम लय", "नमक सलाम यमन", "सावन मौसम विमान", "शाम को सब मिलें।", "विद्यालय में समय से आएँ।"],
  },
  {
    slug: "hi-inscript-sentences", title: "Mangal InScript: Sentences", level: "intermediate", layout: "hi-inscript", min_accuracy: 90,
    instructions: `Conjuncts (संयुक्ताक्षर) are typed as consonant + halant (्, the D key) + consonant. Example: क्ष = क ् ष, प्र = प ् र.`,
    exercises: ["भारत एक विशाल और सुंदर देश है।", "हिंदी हमारी राजभाषा है।", "प्रतिदिन अभ्यास करने से टाइपिंग की गति बढ़ती है।", "स्वच्छता हम सबकी ज़िम्मेदारी है।"],
  },

  // ───────────── Hindi: Mangal Remington (GAIL) ─────────────
  {
    slug: "hi-remington-home", title: "Mangal Remington: Home Row", level: "beginner", layout: "hi-remington", min_accuracy: 85,
    instructions: `Remington (GAIL) uses typewriter key positions and produces Unicode (Mangal) text, as in CPCT.
- Home row: ं (A) े (S) क (D) ि (F) ह (G) ी (H) र (J) ा (K) स (L) य (;) श् (').
- **ि is typed BEFORE the consonant:** कि = F then D.
- The strip under the passage shows the exact keys for the current word.`,
    exercises: ["क र स ह क र स ह", "का रा सा हा की री सी ही", "कि रि सि हि कि रि", "सरकार सहारा हीरा", "राकेश की सारी किताबें"],
  },
  {
    slug: "hi-remington-conjuncts", title: "Mangal Remington: Half Letters & Reph", level: "intermediate", layout: "hi-remington", min_accuracy: 88,
    instructions: `- Half letters have their own keys (Shift + key), e.g. स् = Shift+L, त् = Shift+R.
- **Reph (र्) is typed AFTER the letter** it sits on: कार्य = d k ; Z (Z gives र्).
- प्र, क्र, ग्र: type the consonant, then z for ्र.`,
    exercises: ["कार्य धर्म सूर्य वर्ष", "स्थिति विद्या प्रकाश", "प्रधानमंत्री राष्ट्रपति", "स्वतंत्रता दिवस पर्व", "क्षमा श्रम ज्ञान त्रिभुज"],
  },
  {
    slug: "hi-remington-sentences", title: "Mangal Remington: Sentences", level: "advanced", layout: "hi-remington", min_accuracy: 90, min_wpm: 15,
    instructions: `Exam-style sentences. Purna viram (।) is Shift + A.`,
    exercises: ["सभी कर्मचारी समय पर कार्यालय पहुँचें।", "परीक्षा का परिणाम अगले सप्ताह घोषित किया जाएगा।", "आवेदन पत्र के साथ सभी आवश्यक प्रमाण पत्र संलग्न करें।"],
  },

  // ───────────── Hindi: Kruti Dev 010 ─────────────
  {
    slug: "hi-krutidev-home", title: "Kruti Dev: Home Row", level: "beginner", layout: "hi-krutidev", min_accuracy: 85,
    instructions: `Kruti Dev 010 uses the Remington layout. If the Kruti Dev font is installed on this computer, the passage is shown in Kruti Dev glyphs exactly as in SSC and state exams; otherwise it is shown in Unicode Hindi.
- Home row: ं े क ि ह ी र ा स य श्
- ि is typed before the consonant; reph (र्) after it.`,
    exercises: ["क र स ह क र स ह", "का रा सा हा की री सी ही", "कि रि सि हि", "सरकार सहारा हीरा"],
  },
  {
    slug: "hi-krutidev-words", title: "Kruti Dev: Common Words", level: "intermediate", layout: "hi-krutidev", min_accuracy: 88,
    instructions: `Frequent words from typing-exam passages.`,
    exercises: ["और का की के में है हैं को से पर", "सरकार शिक्षा विकास योजना", "कार्यालय अधिकारी कर्मचारी", "न्याय अधिकार कर्तव्य स्वतंत्रता"],
  },
  {
    slug: "hi-krutidev-passage", title: "Kruti Dev: Exam Passage", level: "advanced", layout: "hi-krutidev", min_accuracy: 90, min_wpm: 20,
    instructions: `A short exam-style passage. Keep going; do not stop for errors.`,
    exercises: ["भारत एक लोकतांत्रिक देश है। यहाँ जनता अपने प्रतिनिधियों का चुनाव स्वयं करती है। संविधान सभी नागरिकों को समान अधिकार देता है और उनके कर्तव्य भी निर्धारित करता है।"],
  },

  // ───────────── Hindi: Phonetic ─────────────
  {
    slug: "hi-phonetic-basics", title: "Hindi Phonetic: Basics", level: "beginner", layout: "hi-phonetic", min_accuracy: 85,
    instructions: `Phonetic typing is **transliteration**, not a keyboard layout: you type English letters for the sound.
- namaste → नमस्ते, bhaarat → भारत, hiMdii → हिंदी
- Long vowels are doubled: aa (ा), ii (ी), uu (ू). ं is M, ः is H.
- Capital letters matter: T ट / t त, D ड / d द, N ण / n न, Sh ष / sh श.
- The key strip under the passage shows exactly what to type.`,
    exercises: ["नमस्ते कमल", "भारत हिंदी भाषा", "माता पिता भाई बहन", "पानी खाना घर"],
  },
  {
    slug: "hi-phonetic-sentences", title: "Hindi Phonetic: Sentences", level: "intermediate", layout: "hi-phonetic", min_accuracy: 88,
    instructions: `Whole sentences in phonetic mode. | gives purna viram (।).`,
    exercises: ["भारत एक विशाल देश है।", "हिंदी हमारी राजभाषा है।", "समय का सदुपयोग सफलता की कुंजी है।"],
  },
];

export interface SeedPassage {
  title: string;
  layout: string;
  language: "en" | "hi";
  difficulty: "easy" | "medium" | "hard";
  category: string;
  content: string;
}

const en = (title: string, difficulty: SeedPassage["difficulty"], category: string, content: string): SeedPassage => ({ title, layout: EN, language: "en", difficulty, category, content });
const hi = (title: string, difficulty: SeedPassage["difficulty"], category: string, content: string): SeedPassage => ({ title, layout: "hi-inscript", language: "hi", difficulty, category, content });

export const PASSAGES: SeedPassage[] = [
  en("The Value of Practice", "easy", "general", "Practice is the key to learning any skill. When you practise a little every day, your brain slowly builds new paths that make the task easier. At first you may feel slow and make many mistakes, but this is normal. Keep going, and one day you will notice that you can do without thinking what once needed all your attention."),
  en("A Walk in the Park", "easy", "story", "Every morning Meera walks in the park near her house. She likes the cool air, the singing birds and the smell of wet grass. Many people come to the park to run, to play or simply to sit on the benches and read the newspaper. For Meera, the morning walk is the best part of the day."),
  en("Our Planet", "easy", "general", "The Earth is the only planet we know that supports life. It has air to breathe, water to drink and land to grow food. We must take care of it by saving water, planting trees and reducing waste. Small actions by millions of people can make a big difference to the health of our planet."),
  en("The Computer", "easy", "technology", "A computer is a machine that follows instructions to process information. It can add numbers, store documents, play music and connect us with people around the world. Computers are used in schools, banks, hospitals and offices. Learning to use a computer well, including fast and accurate typing, opens many doors."),
  en("Time Management", "medium", "business", "Successful people are rarely busier than others; they simply manage their time better. They plan the day in advance, decide which tasks matter most and do those first. They avoid distractions, say no to unnecessary meetings and take short breaks to stay fresh. Good time management reduces stress and leaves room for family, health and hobbies."),
  en("Customer Service", "medium", "business", "Excellent customer service is one of the most powerful advantages a business can have. Customers remember how they were treated long after they forget the price they paid. A friendly greeting, a patient answer and a quick solution to a problem can turn an ordinary buyer into a loyal supporter. Every employee, not only the sales team, shapes the experience of the customer."),
  en("The Internet", "medium", "technology", "The internet has changed the way we live, work and learn. Information that once took days to find in a library is now available in seconds. Students attend classes online, businesses sell their products across the world and families stay in touch through video calls. However, the internet also brings new risks, such as false news and online fraud, so every user must learn to think critically and protect personal information."),
  en("Importance of Education", "medium", "general", "Education is the foundation of a strong society. It gives people the knowledge and skills they need to earn a living, but it also teaches them to think clearly, to ask questions and to respect the views of others. A country that invests in schools, teachers and libraries invests in its own future. Every child, whether rich or poor, deserves the chance to learn."),
  en("Indian Railways", "medium", "general", "Indian Railways is one of the largest railway networks in the world. Every day thousands of trains carry millions of passengers and huge amounts of goods across the country. From crowded suburban trains in Mumbai to luxury tourist trains in Rajasthan, the railways connect villages, towns and cities. For many families, a train journey is still the most affordable way to travel long distances."),
  en("Healthy Habits", "medium", "health", "Healthy habits are built through small, consistent choices. Drinking enough water, eating fresh fruit and vegetables, walking for thirty minutes and sleeping seven to eight hours each night can greatly improve both body and mind. It is easier to change one habit at a time than to change everything at once. Start small, be patient and celebrate progress."),
  en("Digital Payments", "hard", "technology", "Over the last decade, digital payments have transformed everyday transactions. Using a mobile phone, a customer can now pay a street vendor, transfer money to a relative or settle an electricity bill within seconds. The Unified Payments Interface, introduced in 2016, processes billions of transactions every month. While this convenience has encouraged financial inclusion, it has also made cyber security awareness essential; users should never share their PIN, one-time password or banking details with anyone."),
  en("Climate Change", "hard", "general", "Climate change refers to long-term shifts in temperatures and weather patterns. Although some of these shifts are natural, scientists agree that human activities, particularly the burning of coal, oil and gas, have been the main driver since the nineteenth century. The consequences include rising sea levels, more frequent heatwaves, droughts and floods, and threats to food security. Addressing the problem requires cooperation between governments, industries and individuals, as well as investment in renewable energy and sustainable agriculture."),
  en("Office Etiquette", "hard", "business", "Professional behaviour at the workplace goes far beyond arriving on time. It includes responding to emails promptly, keeping shared spaces tidy, respecting colleagues' opinions during meetings and maintaining confidentiality about sensitive information. Mobile phones should be kept on silent, and personal calls limited to break times. Courtesy, punctuality and reliability build a reputation that often matters as much as technical ability when promotions are considered."),
  en("The Right to Information", "hard", "legal", "The Right to Information Act, 2005, empowers every citizen of India to request information from a public authority, which is required to reply within thirty days. The Act was designed to promote transparency and accountability in the working of every public authority. Applications may be submitted in writing or electronically, along with the prescribed fee. Certain categories of information, such as matters affecting national security, are exempt from disclosure."),
  en("Artificial Intelligence", "hard", "technology", "Artificial intelligence describes computer systems that perform tasks normally requiring human intelligence, such as recognising speech, translating languages, identifying images and making decisions. Modern systems learn patterns from very large collections of data rather than following rules written by programmers. These technologies offer remarkable opportunities in medicine, education and agriculture, yet they also raise serious questions about privacy, employment, fairness and responsibility."),
  en("Banking Basics", "medium", "business", "A bank accepts deposits from the public and lends money to individuals and businesses. A savings account pays a small rate of interest and allows the holder to withdraw money whenever needed, while a fixed deposit offers a higher rate for money kept for an agreed period. Before taking a loan, a borrower should compare interest rates, processing charges and repayment terms carefully."),

  hi("भारत देश", "easy", "general", "भारत एक विशाल देश है। यहाँ अनेक धर्मों, भाषाओं और संस्कृतियों के लोग मिलजुल कर रहते हैं। हिमालय पर्वत इसकी उत्तर दिशा में है और दक्षिण में हिंद महासागर है। भारत की नदियाँ, वन और पर्वत इसकी सुंदरता को बढ़ाते हैं। हमें अपने देश पर गर्व है।"),
  hi("समय का महत्व", "easy", "general", "समय सबसे मूल्यवान धन है। बीता हुआ समय कभी वापस नहीं आता। जो व्यक्ति समय का सही उपयोग करता है, वह जीवन में अवश्य सफल होता है। विद्यार्थियों को अपनी दिनचर्या बनाकर उसका पालन करना चाहिए। समय पर सोना, समय पर उठना और समय पर पढ़ना अच्छी आदतें हैं।"),
  hi("पर्यावरण संरक्षण", "medium", "general", "पर्यावरण की रक्षा करना हम सबका कर्तव्य है। बढ़ती जनसंख्या, उद्योगों और वाहनों के कारण वायु और जल प्रदूषण लगातार बढ़ रहा है। वृक्ष लगाकर, पानी बचाकर और प्लास्टिक का कम उपयोग करके हम पर्यावरण को सुरक्षित रख सकते हैं। यदि आज हमने ध्यान नहीं दिया तो आने वाली पीढ़ियों को इसका गंभीर परिणाम भुगतना पड़ेगा।"),
  hi("कंप्यूटर का युग", "medium", "technology", "आज का युग कंप्यूटर का युग है। बैंक, रेलवे, अस्पताल, विद्यालय और सरकारी कार्यालय सभी जगह कंप्यूटर का उपयोग हो रहा है। कंप्यूटर की सहायता से कठिन से कठिन कार्य कम समय में और अधिक शुद्धता से किए जा सकते हैं। इसलिए प्रत्येक युवा को कंप्यूटर और टाइपिंग का ज्ञान अवश्य होना चाहिए।"),
  hi("लोकतंत्र", "medium", "general", "भारत विश्व का सबसे बड़ा लोकतंत्र है। लोकतंत्र में जनता अपने प्रतिनिधियों का चुनाव स्वयं करती है। प्रत्येक नागरिक को मतदान का अधिकार प्राप्त है। संविधान सभी नागरिकों को समानता, स्वतंत्रता और न्याय का अधिकार देता है। एक जागरूक नागरिक ही लोकतंत्र को मज़बूत बना सकता है।"),
  hi("कार्यालय सूचना", "medium", "office", "सभी अधिकारियों एवं कर्मचारियों को सूचित किया जाता है कि आगामी सोमवार से कार्यालय का समय प्रातः दस बजे से सायं पाँच बजे तक रहेगा। सभी कर्मचारी समय पर उपस्थित होकर अपनी उपस्थिति दर्ज करें। देर से आने वाले कर्मचारियों के विरुद्ध नियमानुसार कार्यवाही की जाएगी।"),
  hi("शिक्षा का अधिकार", "hard", "legal", "शिक्षा का अधिकार अधिनियम के अंतर्गत छह से चौदह वर्ष की आयु के प्रत्येक बच्चे को निःशुल्क और अनिवार्य शिक्षा प्राप्त करने का अधिकार है। इस अधिनियम के अनुसार निजी विद्यालयों में भी पच्चीस प्रतिशत स्थान आर्थिक रूप से कमज़ोर वर्ग के बच्चों के लिए आरक्षित किए गए हैं। सरकार का उद्देश्य है कि कोई भी बच्चा शिक्षा से वंचित न रहे।"),
  hi("किसान और कृषि", "hard", "general", "भारत एक कृषि प्रधान देश है और देश की अधिकांश जनसंख्या अपनी आजीविका के लिए कृषि पर निर्भर है। किसान दिन रात परिश्रम करके अन्न उत्पन्न करता है, फिर भी उसे अपनी उपज का उचित मूल्य नहीं मिल पाता। आधुनिक तकनीक, सिंचाई की बेहतर सुविधाएँ, उन्नत बीज और सरल ऋण व्यवस्था से किसानों की स्थिति में सुधार किया जा सकता है।"),
];

export const TESTS: { title: string; description: string; layout: string; duration_seconds: number; difficulty: "easy" | "medium" | "hard" | null; allow_backspace: boolean }[] = [
  { title: "1 Minute Speed Test", description: "Quick English speed check with a random passage.", layout: EN, duration_seconds: 60, difficulty: null, allow_backspace: true },
  { title: "2 Minute Test", description: "English typing test, random passage.", layout: EN, duration_seconds: 120, difficulty: null, allow_backspace: true },
  { title: "3 Minute Test", description: "English typing test, random passage.", layout: EN, duration_seconds: 180, difficulty: null, allow_backspace: true },
  { title: "5 Minute Standard Test", description: "Standard 5-minute English test used for certificates.", layout: EN, duration_seconds: 300, difficulty: "medium", allow_backspace: true },
  { title: "10 Minute Exam Practice", description: "Exam-style 10-minute English test (hard passages).", layout: EN, duration_seconds: 600, difficulty: "hard", allow_backspace: true },
  { title: "15 Minute Endurance Test", description: "15-minute English stamina test.", layout: EN, duration_seconds: 900, difficulty: null, allow_backspace: true },
  { title: "Hindi Mangal (InScript) – 5 Minutes", description: "Unicode Hindi (Mangal) InScript test, CPCT pattern.", layout: "hi-inscript", duration_seconds: 300, difficulty: null, allow_backspace: true },
  { title: "Hindi Mangal Remington (GAIL) – 5 Minutes", description: "Unicode Remington (GAIL) Hindi test.", layout: "hi-remington", duration_seconds: 300, difficulty: null, allow_backspace: true },
  { title: "Hindi Kruti Dev – 10 Minutes", description: "Kruti Dev 010 Remington test, SSC / state exam pattern.", layout: "hi-krutidev", duration_seconds: 600, difficulty: null, allow_backspace: true },
];
