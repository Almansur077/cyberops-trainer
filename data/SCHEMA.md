# Module JSON schema (one file per module: data/M01.json ... data/M27.json)
{
  "id": "M01",                      // M01..M27
  "att": 1,                         // 1 for M01-M13, 2 for M14-M27
  "title_en": "Cybersecurity Threats, Vulnerabilities, and Attacks",
  "title_ru": "Угрозы, уязвимости и атаки",
  "summary_ru": "1-2 sentences: what this module is about and why it matters for the exam.",
  "theory": [                       // 6-10 blocks covering ALL key topics of the slides
    {
      "h_ru": "Заголовок блока на русском",
      "h_en": "Original English section topic (Cisco wording)",
      "ru": "Простое объяснение на русском, 3-8 предложений. Можно списки строками, начинающимися с '- '. Можно **жирный**. Аналогии из жизни приветствуются.",
      "en": "Key English wording the exam uses: 2-5 short sentences/definitions in Cisco style, PARAPHRASED (not copied verbatim from slides).",
      "terms": [["Threat actor", "злоумышленник / источник угрозы"], ["Zero-day", "уязвимость, о которой производитель ещё не знает"]]
    }
  ],
  "tables": [                       // optional, 0-3 compact comparison tables valuable for the exam (ports, protocols, attack types, commands, etc.)
    {"title": "Common ports", "head": ["Port","Protocol","Note"], "rows": [["22","SSH","secure remote access"]]}
  ],
  "labs": [                         // labs/Packet Tracer activities from the student's TSIS reports that belong to THIS module (may be empty)
    {"name": "1.2.13 Lab — Explore Social Engineering Techniques",
     "ru": "Что делали и главные выводы, 2-5 предложений, на русском, с ключевыми командами/инструментами если есть.",
     "cmds": ["optional list of commands/tools used, e.g. nslookup, sudo ufw enable"]}
  ],
  "traps": ["Short RU tips about typical exam traps for this module, 3-6 items, e.g. 'Не путай virus (нужен носитель) и worm (сам распространяется)'"],
  "questions": [                    // EXACTLY 12 questions, English, Cisco CCNA/CyberOps exam style
    // type "mc": one correct answer. answer = index into options (0-based)
    {"type": "mc", "q": "A user receives an email that appears to be from the bank asking to verify account credentials via a link. Which type of attack is this?",
     "options": ["phishing","vishing","whaling","pretexting"], "answer": 0,
     "explain_ru": "Почему правильный ответ верный и почему остальные нет (2-4 предложения, по-русски).",
     "keywords": [["phishing","фишинг — мошенническое письмо"],["vishing","voice phishing — по телефону"]]},
    // type "multi": several correct answers ("Choose two." / "Choose three." MUST be in q). answer = array of indices
    {"type": "multi", "q": "Which two ... ? (Choose two.)", "options": ["a","b","c","d","e"], "answer": [1,3], "explain_ru": "...", "keywords": [["..","..."]]},
    // type "match": drag/match style. pairs = [[left, right], ...] 3-6 pairs; rights must be unique
    {"type": "match", "q": "Match the attack to its description.", "pairs": [["worm","self-replicates across the network"],["trojan","disguised as legitimate software"]], "explain_ru": "...", "keywords": [["..","..."]]}
  ]
}
Rules for questions:
- 12 per module: ~8 mc, ~2 multi, ~2 match. At least 5 must be SCENARIO-based ("An analyst notices...", "A company wants to...", "Refer to the output...").
- Options 4 for mc, 5-6 for multi. Distractors plausible (real terms from the same module). Correct answer position must vary (don't always put it first).
- Strictly based on the module slides content. Cover different topics of the module, not all from one slide.
- explain_ru: explain in Russian, mention the English keyword that gives the answer away.
- keywords: 1-4 pairs [EN term, RU explanation].
Hard rules:
- Valid JSON (no comments, no trailing commas). UTF-8. Use straight double quotes; escape inner quotes.
- Do NOT copy long verbatim passages from slides; write in your own words (short standard definitions/terms are fine).
- NEVER include any personal data from the TSIS reports (student name, instructor name, group, dates, university, emails, IPs that identify the student). Labs are described generically ("в лабе мы...").
