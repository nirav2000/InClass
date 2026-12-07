(function(root){
"use strict";
// A curated print variant of every permanent InClass lesson. Do not fall back to a
// generic dump of app exercises: the coverage test requires an explicit case.
const Q=(prompt,answer,category="recall",lines=1,extra={})=>Object.assign({prompt,answer,category,lines},extra);
const S=(title,tier,questions,note="",pageBreak=false)=>({title,tier,questions,note,pageBreak});
const T=(term,meaning)=>({term,meaning});
const study=(title,text)=>({title,text});
const code={required:"School task",understanding:"Understand why",extension:"Optional extension"};
const connections={
 "2026-09-25-english-plurals-y5":{backward:"Use nouns you already know, then distinguish one object from many.",forward:"Recognising a suffix helps with future word-building and sentence grammar.",crossTopic:"Combine spelling choice, vocabulary meaning and original sentences."},
 "2026-10-05-english-cat-vocabulary":{backward:"Use earlier sentence work to spot which noun, verb or adjective belongs in a blank.",forward:"Precise word choices prepare you for reading comprehension and explanations of writer's effects.",crossTopic:"Use grammar, word meanings, context and creative writing together."},
 "2026-11-09-english-floss-y5":{backward:"Revisit 'bristling' from cat vocabulary and 'classes' from the plurals lesson.",forward:"Notice the separate -sion / -tion endings mentioned for next week's school spelling rule.",crossTopic:"Connect hearing vowel sounds, spelling patterns, meanings and written sentences."},
 "2026-09-french-pets":{backward:"Start with the English idea of naming and describing familiar pets.",forward:"The nouns and colours are the building blocks for future opinions and avoir sentences.",crossTopic:"Say a French noun, choose its article, agree its describing word and write the full sentence."},
 "2026-10-05-french-opinions":{backward:"Recycle the animals from Week 1 and move from un chien (one dog) to les chiens (dogs in general).",forward:"Opinion phrases will later combine with new verb forms and reasons.",crossTopic:"Connect French pronunciation, plural nouns, connectors and handwritten sentences."},
 "2026-10-05-french-opinions-v2":{backward:"Start from Week 1 pet vocabulary; use familiar animal nouns in a new pattern.",forward:"Speaking and transforming sentence patterns helps with unseen writing later.",crossTopic:"Hear, say, understand, transform, read and write the same idea."},
 "2026-11-02-french-avoir":{backward:"Reuse Week 1 pet words while you practise all six forms of avoir.",forward:"Avoir is a verb used to build many more sentences in other tenses and topics.",crossTopic:"Hear the phrase, spot the pronoun, choose the form and write it accurately."},
 "2026-12-07-french-avoir-etre":{backward:"Revisit the avoir and être conjugations taught in November, together with animals and descriptions from September.",forward:"Choosing a verb by its meaning prepares Sai to build unfamiliar sentences and compare present with future tenses.",crossTopic:"Listen to French pronunciation, interpret sentence meanings, match subject pronouns, and practise accurate written forms."},
 "2026-11-30-french-etre":{backward:"Use earlier avoir, animals and colours: J’ai un chat noir (I have a black cat) versus Le chat est noir (The cat is black).",forward:"Être is a building block for describing people and things and later expressing different tenses.",crossTopic:"Combine pronunciation, conjugation, pet vocabulary, adjective agreement and original sentences."},
 "2026-11-09-french-spider-alphabet":{backward:"Retrieve pets, colours, opinions and avoir from all prior French lessons.",forward:"Use the spider diagram and French letter names to prepare for the upcoming unit assessments.",crossTopic:"Combine alphabet sounds, accurate spelling, grammar and original pet sentences."}
};
function build(w){
 if(!w||!w.id)return null;
 let school="",note="",focus="",concepts=[],guide=[],sections=[],source=w.source||"";
 const english=w.subjectKey==="english";
 if(w.id==="2026-09-25-english-plurals-y5"){
  focus="Spell the twelve assigned plurals, explain the spelling choice, and use words accurately.";
  school="Learn the 12 Year 5 plural words, meanings and original sentences. Practise the school's 4 dictated spellings + 4 definitions + 4 sentences.";
  guide=[study("School word list (cover for the independent test)",w.words.map(x=>x.word).join(" · ")),study("Starter","A noun names something; a plural means more than one. Most nouns add -s; many ending s, x, z, ch or sh add -es.")];
  concepts=[T("Noun","A naming word such as bench or planet."),T("Plural","A form meaning more than one."),T("Suffix","Letters added to the end of a word, such as -es in benches."),T("Irregular plural","A plural that changes in a less predictable way, like mouse to mice.")];
  sections=[
   S("School-style spelling check","required",w.words.slice(0,4).map((x,i)=>Q("Dictation "+(i+1)+": adult says the word. Write it without looking at the word list.",x.word,"recall",1,{adultCue:"Read aloud: "+x.word})).concat(w.words.slice(4,8).map((x,i)=>Q("Definition "+(i+1)+": "+x.definition+".",x.word,"recall",1))).concat(w.words.slice(8,12).map((x,i)=>Q("Sentence "+(i+1)+": write your own meaningful sentence using '"+x.word+"'.","Accept an original sentence using '"+x.word+"' correctly in context.","writing",2))),"Parent: read the four dictation words from the answer key. Fold away the word list during the test.",true),
   S("Explain the rule","understanding",[
    Q("What is the difference between a noun and its plural? Show an example.","A noun names a thing. Its plural means more than one, e.g. bench/benches.","concept",2),
    Q("Why does torch become torches, but planet becomes planets?","Torch ends ch, so add -es; planet uses the usual -s.","concept",2),
    Q("Write the plurals of mouse, foot and goose. Why cannot we just add -s?", "mice; feet; geese. These are irregular plurals.","concept",2),
    Q("Volcano becomes volcanoes. Is the final -o covered by the s/x/z/ch/sh rule?","No. Volcanoes is an extra spelling pattern/exception to the displayed rule.","concept",2)
   ]),
   S("Make a new connection","extension",[
    Q("Write the plural of 'class'. Explain why it ends -sses.","classes. Class already ends ss; add -es.","transfer",2),
    Q("Invent a short museum sign using at least two of: statues, protagonists, volcanoes.","Any natural sign using two listed plural words correctly.","transfer",3)
   ])
  ];
 } else if(w.id==="2026-10-05-english-cat-vocabulary"){
  focus="Choose the word that fits the context, then explain its effect.";
  school="Complete all 20 choices from the two supplied pages, then write three original sentences. The third source page was not supplied.";
  note="Only pages 1 and 2 of 3 were supplied. This printable practice covers those 20 visible questions, not an invented third page.";
  concepts=[T("Context clue","Nearby words that help us work out the meaning."),T("Precise vocabulary","A word that gives a more exact picture than a vague word."),T("Mood","The feeling that a piece of writing creates."),T("Effect","What the reader pictures or feels because of a word.")];
  guide=[study("Worked example","The cat PROWLED silently. 'Prowled' means moved quietly, often while hunting; 'walked' is less precise.")];
  sections=[
   S("All 20 choices from the supplied pages","required",w.questions.map((x,i)=>Q(x.sentence.replace(/^\d+\.\s*/,"")+"  Choose: "+x.options.join(" / ")+".",x.answer+" — "+x.explanation,"recall",1)),"Circle or write the best word, then compare your reasoning with the parent key."),
   S("Create your own writing","required",[
    Q("Write an original sentence using 'inquisitive'.","Accept a sentence showing curiosity/eagerness to discover.","writing",2),
    Q("Write an original sentence using 'bedraggled'.","Accept a sentence meaning wet, dirty and untidy.","writing",2),
    Q("Write an original sentence using 'poised'.","Accept a sentence showing being balanced/prepared to act.","writing",2)
   ]),
   S("Explain rather than guess","understanding",[
    Q("Why is 'slunk' stronger than 'walked' for a frightened cat?","It implies quiet, cautious movement, which conveys nervousness.","concept",2),
    Q("What is the difference between 'stalked' and 'chased'?","Stalked is quiet deliberate following; chased suggests fast pursuit.","concept",2),
    Q("Choose 'placid' or 'skittish' for a relaxed cat by the fire. Explain.","Placid: calm and peaceful; skittish: easily startled.","concept",2)
   ]),
   S("Unseen transfer","extension",[
    Q("A dog crept under a chair whenever it heard thunder. Choose a precise word for its movement and explain the mood.","Possible: slunk. Creates a frightened, cautious mood; accept justified alternatives.","transfer",3)
   ])
  ];
 } else if(w.id==="2026-11-09-english-floss-y5"){
  focus="Distinguish the FLOSS ending pattern from other reasons English doubles letters.";
  school="Learn all 12 Year 5 spellings and meanings. Practise the school's 4 heard spellings + 4 definitions + 4 original sentences. Test date not supplied.";
  note="The Year 6 list is optional and is NOT set as Year 5 work. 'Forbidden' is the school starter but its dd is not strict final f/l/s/z FLOSS.";
  guide=[study("All 12 required Year 5 spellings (cover for the test)",w.schoolTask.year5Words.join(" · ")),study("Worked example","Hill: one syllable, short i and final l, so we usually write ll. Heel has a different vowel sound, so the same rule does not apply.")];
  concepts=[T("Vowel sound","A sound such as short i in sit. A written vowel letter is not always a whole sound."),T("Consonant","A sound made with some airflow stopped; f, l, s and z are consonant letters."),T("Syllable","One beat of speech: hill has one; muf-fin has two."),T("FLOSS rule","A usual spelling pattern for one-beat words with a short vowel followed by final f, l, s or z; the consonant is often doubled."),T("Base word and suffix","The original word and an ending added to it, such as nuzzle + -ing becoming nuzzling.")];
  sections=[
   S("School-format 12-question test","required",w.words.slice(0,4).map((x,i)=>Q("Dictation "+(i+1)+": listen to the adult. Write the spelling.",x.word,"recall",1,{adultCue:"Read aloud: "+x.word})).concat(w.words.slice(4,8).map((x,i)=>Q("Definition "+(i+1)+": "+x.definition+".",x.word,"recall",1))).concat(w.words.slice(8,12).map((x,i)=>Q("Sentence "+(i+1)+": use '"+x.word+"' in an original sentence.","Accept the exact spelling and a sentence showing its meaning: "+x.definition+".","writing",2))),"Hide the word bank for this independent check. Parent reads the first four words from the answer sheet.",true),
   S("Why does the spelling change?","understanding",[
    Q("What is a syllable? Count the beats in hill and muffin.","One spoken beat. Hill has 1; muf-fin has 2.","concept",2),
    Q("Why does 'miss' have ss but 'leaf' has one final f?","Miss has a one-beat short vowel followed by final s; leaf has a long vowel sound.","concept",2),
    Q("The school starter asks about 'forbidden'. Is its dd the strict FLOSS rule? Explain.","No. FLOSS covers final f/l/s/z in certain one-beat words. Forbidden is a different double-consonant pattern related to forbid.","concept",3),
    Q("Which does NOT have doubled letters: drizzle, bristling, paddle? Why?", "Bristling. Bristle loses the e before -ing; it has no doubled consonant.","concept",2)
   ]),
   S("Try unfamiliar examples","extension",[
    Q("Spell the one-syllable word /fiz/ meaning a gentle bubbling sound. Why?","fizz: short i then final z, usually zz.","transfer",2),
    Q("What is the plural of 'class'? Connect two spelling rules.","classes: keep the ss and add -es because the singular ends in s.","transfer",2)
   ])
  ];
 } else if(w.id==="2026-09-french-pets"){
  focus="Build new French sentences from animals, colours and descriptions, not just recall a list.";
  school="Learn pet words, colours and describing words. Use the school frame J'ai + animal + colour + et + description.";
  guide=[study("Quick vocabulary",w.animals.slice(0,8).map(x=>x.fr+" = "+x.en).join(" · ")),study("Sentence pattern","J'ai un chien noir et mignon. = I have a black and cute dog.  J'ai une souris blanche et mignonne. = I have a white and cute mouse.")];
  concepts=[T("Noun gender","French nouns belong to grammatical groups called masculine and feminine; a mouse is 'une souris', even if its sex is unknown."),T("Article","A little word attached to the noun: un for masculine; une for feminine here."),T("Adjective","A word that describes a noun, such as colour or personality."),T("Agreement","In French, the describing word may change to match the noun's grammatical gender.")];
  sections=[
   S("School vocabulary and sentences","required",[
    ...w.animals.slice(0,6).map(x=>Q("Translate into French, including 'a': "+x.en+".",x.fr,"recall",1)),
    Q("Write in French: I have a black dog.","J'ai un chien noir.","writing",2),
    Q("Write in French: I have a white mouse.","J'ai une souris blanche.","writing",2),
    Q("Write in French: I have a cute, blue bird. Join the colour and quality with 'et'.","J'ai un oiseau bleu et mignon.","writing",2),
    Q("Create your OWN French sentence using a pet, a colour and a description.", "Accept J'ai + un/une animal + correctly agreeing colour + et + description, with sensible meaning.","writing",3)
   ],"Say the French aloud before you write it."),
   S("Find the reason","understanding",[
    Q("Why is it 'un chien' but 'une souris'? Does this tell us the animal's sex?","They belong to different grammatical noun-gender groups; it does not necessarily describe the individual animal's sex.","concept",2),
    Q("Compare un chat noir and une souris noire. What changed and why?","Noir changes to noire to agree with the feminine noun souris.","concept",2),
    Q("What is the purpose of 'et' in a sentence?","It means 'and' and connects descriptions/ideas.","concept",2)
   ]),
   S("Build something new","extension",[
    Q("Change 'J'ai un chien vert et intelligent' so it describes a mouse.","J'ai une souris verte et intelligente.","transfer",2),
    Q("Draw your own imaginary pet. Label it using three French words.", "Accept a labelled pet with correctly formed noun, colour, description.","transfer",2,{draw:true})
   ])
  ];
 } else if(w.id==="2026-10-05-french-opinions"||w.id==="2026-10-05-french-opinions-v2"){
  const v2=!!w.opinionsV2;
  focus=v2?"Say, understand, change and then write new French opinions.":"Express likes and dislikes about animals using plural nouns.";
  school="Use the five opinion phrases and animal words to write joined opinions for Chantal, Ahmed, Ethan and Sophie from the supplied clues.";
  note="The school's printed Chantal sentence says she hates birds, which conflicts with the negative picture that appears to show a goldfish. The answer guide follows the picture/reference sheet and flags this as uncertain, not an official correction.";
  guide=[study("Opinion phrase bank",w.opinions.map(x=>x.fr+" = "+x.en).join(" · ")),study("Useful nouns",w.opinionAnimals.map(x=>x.fr+" = "+x.en).join(" · ")),study("Worked example","J'aime les chats mais je n'aime pas les chiens. = I like cats but I do not like dogs.")];
  concepts=[T("Opinion","A statement about what you think or feel, not a proven fact."),T("Plural","More than one; French often says les chiens for dogs in general."),T("Elision","French shortens je to j' before a vowel, so je + aime becomes j'aime."),T("Connector","Et means and; mais means but, often showing contrast.")];
  const people=[
   Q("Chantal loves birds but hates the pictured goldfish. Write 'Je m'appelle Chantal' then her two opinions joined by mais.","Je m'appelle Chantal. J'adore les oiseaux mais je déteste les poissons rouges. (Picture-led interpretation; printed text conflicts.)","writing",3),
   Q("Ahmed likes dogs AND prefers goldfish. Write two joined French opinions.","J'aime les chiens et je préfère les poissons rouges.","writing",3),
   Q("Ethan does NOT like dogs AND hates mice. Write two joined French opinions.","Je n'aime pas les chiens et je déteste les souris.","writing",3),
   Q("Sophie loves cats BUT dislikes horses. Write two joined French opinions.","J'adore les chats mais je n'aime pas les chevaux.","writing",3)
  ];
  sections=[
   S("The school writing task","required",people,"Write the sentences in French without copying the word bank after practice."),
   S("Why these words?","understanding",[
    Q("Why is 'J'aime les chiens' used for dogs in general, rather than 'un chien'?","Les refers to dogs as a group/in general; un chien is one dog.","concept",2),
    Q("Why does je + adore become j'adore?","French drops the e in je before the vowel at the start of adore.","concept",2),
    Q("How is 'et' different from 'mais'? Give an example.","Et links ideas (and); mais sets up a contrast (but).","concept",2),
    ...(v2?[Q("Change 'J'aime les chats' into 'I do not like cats'. What stays the same?","Je n'aime pas les chats. The animal phrase les chats stays the same; negation changes the verb phrase.","concept",2)]:[])
   ]),
   S(v2?"Unseen speak → transform → write":"Make an original opinion","extension",[
    Q("Write one NEW sentence about an animal not used in the four homework rows.","Any grammatically correct opinion with les + plural animal and sensible meaning.","transfer",2),
    Q("Say a joined opinion aloud, then write it with the opposite feeling in the second half.","Accept original pair with et or mais and correct changes to the second opinion.","transfer",3)
   ],v2?"Say each answer aloud before writing; this is the optional first-principles version.":"Optional practice, not additional school requirements.")
  ];
 } else if(w.id==="2026-11-02-french-avoir"){
  focus="Know what each avoir form means and select the correct spelling from the subject.";
  school="Learn all six present-tense forms of avoir; spelling matters for je, tu, il/elle, nous, vous and ils/elles. School quick test: Friday 6 Nov 2026.";
  guide=[study("Worked example","Tu as un chien. = You have a dog. Il a un chien. = He has a dog. As and a sound similar but the subject changes the spelling."),study("Revision video (optional, screen required)",w.videoUrl||"")];
  concepts=[T("Verb","A word that tells us what someone does or what is true, like 'have'."),T("Infinitive","The naming form of a verb: avoir = to have."),T("Pronoun","A short word that stands for a person or group: I, you, he, she, we, they."),T("Verb form","A version of the same verb that fits the subject, such as ai/as/a."),T("Present tense","A verb form used for what is happening or generally true now; past and future refer to other times.")];
  sections=[
   S("Six-form school spelling test","required",w.forms.map((x,i)=>Q("Write in French: "+x.english+" ("+x.pronouns+").",x.french,"recall",1)),"Cover the example and try from memory. Match the pronoun to the spelling.",true),
   S("Explain your choice","understanding",[
    Q("Why do tu as and il a have different spellings, although they sound similar?","The subject/pronoun selects a different form of avoir: tu -> as, il/elle -> a.","concept",3),
    Q("What is an infinitive? What is the infinitive of 'j'ai'?","The naming form of a verb; avoir.","concept",2),
    Q("What is present tense? Name another tense without having to learn it.","Used for now/general truth; past or future are other tenses.","concept",2),
    Q("Why do we write j'ai rather than je ai?","Je loses its final e before the vowel sound in ai: j'ai.","concept",2)
   ]),
   S("Connect back to animals","extension",[
    Q("Translate: We have a rabbit.","Nous avons un lapin.","transfer",2),
    Q("Change 'J'ai une souris' to 'They have a mouse' (mixed group).","Ils ont une souris.","transfer",2),
    Q("Write a new French sentence using a different subject and pet.","Accept correct pronoun + avoir form + article + pet noun.","transfer",2)
   ])
  ];
 } else if(w.id==="2026-12-07-french-avoir-etre"){
  focus="Complete the seven original workbook blanks by choosing avoir (have) or être (be) and matching each verb to its subject.";
  school="Monsieur Bloom's 7 December French prep: COMPLETE the ORIGINAL sheet stuck in the SCHOOL EXERCISE BOOK. For seven sentences, choose the present-tense verb avoir (to have) or être (to be) by meaning, then choose the correct verb form for the pronoun. The sheet's conjugation tables may be used. Due Friday 11 December 2026 at 08:30 on Teams. InClass practice or printing does not hand in or complete the original book sheet.";
  note="The seven numbered questions exactly follow the teacher's worksheet. This printable is an additional practice/review copy, not the exercise-book original. The source screenshot was provided by the parent, and Teams shows Not handed in at capture. Do not mark Teams as submitted through InClass.";
  concepts=[
   T("Avoir (to have)","Use to talk about something someone has or a family relationship: Elle a un chien; elle a une sœur."),
   T("Être (to be)","Use to describe what someone is or is like: Je suis amusant; tu es intelligent."),
   T("Subject and pronoun","The subject is who the sentence is about; je, tu, il, elle, nous and ils are pronouns referring to subjects."),
   T("Form and conjugation","The form of a verb must match its subject: je suis / nous sommes; elle a / nous avons."),
   T("Present tense","Used for now or generally true. Past and future describe other times; this school sheet is present tense."),
   T("Adjective versus noun","An adjective describes (sportifs, intelligent); a noun names someone or something (chien, soeur). The word class alone is not a foolproof verb-selection rule.")
  ];
  guide=[
   study("Two-decision method","1. Translate the sentence meaning: does it say HAVE, or does it say BE? 2. Look at the subject, then choose its form from the correct verb table. Never guess only from whether a noun follows."),
   study("School reference: avoir","J'ai = I have · tu as = you have · il/elle a = he/she has · nous avons = we have · vous avez = you have · ils/elles ont = they have."),
   study("School reference: être","je suis = I am · tu es = you are · il/elle est = he/she is · nous sommes = we are · vous êtes = you are · ils/elles sont = they are."),
   study("Model beyond the school seven","Tu ___ un chat. 'You have a cat' uses avoir, with tu → as. Tu ___ content. 'You are happy' uses être, with tu → es."),
   study("Important exception to shortcuts","A noun after the blank does not always mean avoir: Elle est professeur = She is a teacher. Always understand the sentence first."),
   study("Accents and meanings","The original sheet prints une soeur. Standard French can also write une sœur; this variation is not relevant to the verb blank. Accents on être forms do matter: vous êtes.")
  ];
  sections=[
   S("Original school worksheet · seven verb blanks","required",w.questions.map(x=>
    Q(x.n+". "+x.before+" ______ "+x.after,x.answer,"recall",1,{sourceQuestion:x.n,subject:x.pronoun,verb:x.verb,explanation:x.reason})
   ),"Complete the ORIGINAL sheet in the French exercise book. You may use the teacher's tables while choosing these exact seven missing forms.",true),
   S("Explain WHY each verb fits","understanding",[
    Q("Why do 'Elle a un chien' and 'Tu es intelligent' use different verbs?",
      "The first says what she HAS (avoir); the second describes what you ARE (être). The subject then chooses a or es.","concept",3),
    Q("Compare 'Elle a un chien' with 'Nous avons un oiseau'. What changes and what stays the same?",
      "Both use avoir (have). Changing the subject from elle to nous changes the form a to avons.","concept",3),
    Q("Why can you NOT choose avoir whenever a noun follows the gap? Give a counterexample.",
      "A noun can describe identity with être: Elle est professeur means she is a teacher. Decide from meaning first.","concept",3),
    Q("Explain 'pronoun', 'form' and 'present tense' using one of the original seven sentences.",
      "A pronoun names who (e.g. ils); a form matches that pronoun (sont); present means now or generally true.","concept",3)
   ],"Adult: assess the reason separately from recalling the right form. Record any hints needed."),
   S("Connect previous lessons in NEW situations (optional)","extension",[
    Q("I have a black dog. The dog is black. Write both sentences in French.",
      "J'ai un chien noir. Le chien est noir. Use avoir for possession and être for the description.","transfer",3),
    Q("Change 'Elle a un chien' so it means 'They have a dog' (mixed group). Which word must change?",
      "Ils ont un chien. Elle→ils and a→ont; the rest stays the same.","transfer",3),
    Q("Create three new linked French sentences: something someone HAS, what it IS like, and an opinion.",
      "Accept a correct original trio, e.g. J'ai un chat. Le chat est petit. J'aime les chats. Adult reviews grammar and meaning.","transfer",4)
   ],"Optional work connecting animals, adjectives and opinions; not part of the school seven.")
  ];
 } else if(w.id==="2026-11-30-french-etre"){
  focus="Understand what être means, learn the eight printed forms, and translate accurately in both directions.";
  school="Monsieur Bloom's school homework: learn être (to be) from the eight-row reference sheet. The Friday 4 December 2026 test will contain EXACTLY FIVE English-to-French and FIVE French-to-English questions (ten in total). Teams due 08:30. Actual test questions were not supplied.";
  note="The ten test prompts below were created by InClass to rehearse the stated 5+5 format; they are NOT teacher-provided questions. Cover the word bank before independent recall. Optional extensions are not part of the ten marks.";
  concepts=[
   T("Verb","A word expressing doing, having or being. Être means to be."),
   T("Infinitive","The dictionary or naming form: être = to be."),
   T("Pronoun and subject","The subject is whom a sentence describes. Pronouns such as je, tu, il and nous stand for people."),
   T("Verb form","A version of the same verb that matches the subject: suis, es, est, sommes, êtes, sont."),
   T("Conjugation","Choosing a form to match who is described and which tense you need."),
   T("Present tense","Used for now or something generally true. Past and future describe different times.")
  ];
  guide=[
   study("English gives the idea","I am / you are / he is are three forms of one verb. French: je suis / tu es / il est."),
   study("School’s eight printed entries","je suis = I am; tu es = you are (one person); il est = he is; elle est = she is; nous sommes = we are; vous êtes = you are (group); ils sont = they are (boys); elles sont = they are (girls)."),
   study("Listen before you write","Ask an adult to say the French forms. Repeat each one, then cover this table. Note the accent in êtes and the different spelling of es versus est."),
   study("Simple time comparison","Past: I was = j'étais. Present: I am = je suis. Future: I will be = je serai. Only the present is required.")
  ];
  const partA=[
   ["1. Translate: I am.","je suis"],["2. Translate: You are (one person).","tu es"],
   ["3. Translate: She is.","elle est"],["4. Translate: We are.","nous sommes"],
   ["5. Translate: You are (more than one person).","vous êtes"]
  ];
  const partB=[
   ["6. Translate: il est","he is"],["7. Translate: ils sont","they are (boys, but plain 'they are' is correct)"],
   ["8. Translate: elles sont","they are (girls, but plain 'they are' is correct)"],
   ["9. Translate: tu es","you are"],["10. Translate: je suis","I am"]
  ];
  sections=[
   S("School-style Part A · 5 English → French","required",partA.map(x=>Q(x[0],x[1],"recall",1)),"Cover the study guide first. InClass revision prompts, not the actual test.",true),
   S("School-style Part B · 5 French → English","required",partB.map(x=>Q(x[0],x[1],"recall",1)),"English 'they are' can translate either ils sont or elles sont, as the French pronoun supplies the distinction.",true),
   S("Explain the concept, not just an answer","understanding",[
    Q("What is a verb form? Why does English use I am but he is?","Two versions of the verb to be; the subject changes, so the form changes.","concept",3),
    Q("What is the infinitive of je suis? What does infinitive mean?","Être; the dictionary form, before choosing a particular person or tense.","concept",2),
    Q("Why is tu es spelt differently from elle est?","They sound alike, but the pronoun determines the correct verb form and spelling.","concept",2),
    Q("What is present tense? Give a past and future comparison.","Present means now or generally true. Je suis / j'étais / je serai are examples.","concept",2),
    Q("Explain J'ai un chien noir and Le chien est noir.","J'ai uses avoir (have); est uses être (be). Both reuse earlier dog/colour vocabulary.","concept",3)
   ]),
   S("Use previous lessons in new sentences · OPTIONAL","extension",[
    Q("Using the pets and colour lesson: write 'The dog is black' in French.","Le chien est noir.","transfer",2),
    Q("Change La souris est petite to 'The mice are small'. Explain what changes.","Les souris sont petites: plural subject, sont and adjective -s.","transfer",3),
    Q("Make three new French sentences: one using avoir, one using être, one giving an opinion.","Example: J'ai un chat. Le chat est mignon. J'aime les chats. Accept new accurate connected phrases.","transfer",4)
   ])
  ];
 } else if(w.id==="2026-11-09-french-spider-alphabet"){
  focus="Recall connected animal vocabulary, complete the book diagram and practise French letter names.";
  school="Complete the ORIGINAL spider diagram in the school exercise book, revise the ORIGINAL alphabet sheet in the book; two end-of-unit tests were announced without exact test papers.";
  note="This worksheet is extra revision; it does not replace the diagram glued into the exercise book or submit anything to Microsoft Teams. Only the five anchors are confirmed on the school sheet.";
  concepts=[T("Spider diagram","A central idea with branches for related words. It helps organise and retrieve what you know."),T("Alphabet letter name","The spoken name of a letter; it may sound different in French and English."),T("Opinion vs possession","J'aime means I like; j'ai means I have. Different verbs even though both start with j'."),T("Agreement","Some French adjectives change spelling depending on the noun they describe.")];
  guide=[study("Five printed branch examples","Opinions: j'aime · Pets: un chien · Colours: rouge · Size: petit · Personality: intelligent"),study("Alphabet rehearsal","Ask an adult to say the letters A–Z in random order. Point to each, say its French name, then write the letters you hear."),study("French letter-name guide (check against your exercise-book sheet)",w.alphabet.map(x=>x[0]+" = "+x[1]).join(" · "))];
  sections=[
   S("School exercise-book task","required",[
    Q("In your EXERCISE BOOK, finish all five branches: Opinions / Pets / Colours / Size / Personality. On the space here, sketch your own memory spider without a word bank.","Check the school-book diagram is completed. Extra memory spider should have the five categories and relevant French words.","writing",1,{draw:true}),
    Q("Revise the ORIGINAL French alphabet sheet in your exercise book. Ask an adult to dictate eight different letter names; write the eight letters you hear.","Check eight letter names using the full 26-letter key. Adult should record which were spoken; do not invent the teacher's official test.","recall",2,{adultCue:"Choose 8 from the 26 letter names in the parent key."})
   ]),
   S("Unofficial mixed-term practice","understanding",[
    Q("What is the difference between j'ai and j'aime? Use each in a sentence.","J'ai = I have; J'aime = I like. E.g. J'ai un chat. J'aime les chats.","concept",3),
    Q("Why is un chien noir but une souris noire?","Chien is masculine; souris feminine. The adjective often changes to agree.","concept",2),
    ...w.mockQuestions.filter(x=>["pet-dog","pet-mouse","colour-red","opinion-like","avoir-tu","avoir-nous"].includes(x.id)).map(x=>Q(x.prompt,x.answer,"recall",1))
   ],"These are revision examples, NOT a claim about the official end-of-unit test."),
   S("Link three earlier lessons","extension",[
    Q("Write: 'I have a black dog, but I like mice' in two French sentences.","J'ai un chien noir. Mais j'aime les souris. Accept two correct sentences using avoir + opinions.","transfer",3),
    Q("Create your own three-sentence French pet story using avoir, colour and opinion.","Accept accurate sentences connecting a pet, its colour and a personal opinion.","transfer",4)
   ])
  ];
 } else return null;
 return {id:w.id,title:w.title,subject:w.subject,yearGroup:w.yearGroup||"Year 5",date:w.date,focus,school,note,source,guide,concepts,sections,connections:connections[w.id],version:1};
}
function audit(pack){
 if(!pack)return ["No curated worksheet for lesson"];
 const issues=[];
 if(!pack.school||!pack.focus)issues.push("Missing purpose or preserved school assignment");
 if(!Array.isArray(pack.concepts)||pack.concepts.length<3)issues.push("Missing term/prerequisite explanations");
 if(!pack.connections||["backward","forward","crossTopic"].some(k=>!pack.connections[k]))issues.push("Missing backward, forward or cross-topic link");
 for(const tier of ["required","understanding","extension"]){
  const qs=pack.sections.filter(s=>s.tier===tier).flatMap(s=>s.questions);
  if(qs.length<(tier==="required"?2:1))issues.push("Insufficient "+tier+" practice");
  for(const x of qs)if(!x.prompt||!x.answer||!x.category||!(x.lines>=1))issues.push("Incomplete question in "+tier);
 }
 if(!pack.sections.some(s=>s.questions.some(q=>q.category==="concept")))issues.push("No independent conceptual explanation");
 if(!pack.sections.some(s=>s.questions.some(q=>q.category==="transfer")))issues.push("No unseen transfer");
 return issues;
}
root.InClassWorksheets={build,audit,labels:code};
})(window);
