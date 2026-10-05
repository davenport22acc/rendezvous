# Pitch scripts and promo video

## 30 s promo video, B2C cut (silent, text on screen) – `marketing/promo-30s.html`, rendered to MP4 via `marketing/render_video.py`
| Time | Scene | On screen |
|---|---|---|
| 0 to 5 s | Group chat bubbles pile up, counter runs to 47 | "Jeder Gruppenplan stirbt im Gruppenchat." |
| 5 to 10 s | Five people with Copilot, ChatGPT, Claude, Gemini, no agent; walls rise between them | "Alle haben einen Agenten. Aber Copilot redet nicht mit ChatGPT, und Mia hat gar keinen." |
| 10 to 16 s | Lines converge on Rendezvous, only striped busy blocks travel | "Rendezvous ist der neutrale Tisch. Geteilt werden nur Busy-Zeiten und Wünsche." |
| 16 to 22 s | Proposal card Kaprun, 13. Nov; "Soll ich zusagen?"; five votes turn green | "Faire Vorschläge, in Minuten. Und ein Ja gibt es nur mit deinem OK." |
| 22 to 27 s | Task list ticks off with owners | "Und dann ist klar, wer was bucht." |
| 27 to 30 s | Logo | "Ein Plan. Jeder Kalender. Jeder Agent. Für Teams in Copilot. Für Freunde in WhatsApp." |

## 30 s promo video, B2B cut (main video for pilots) – `marketing/promo-b2b-30s.html`
| Time | Scene | On screen |
|---|---|---|
| 0 to 5 s | Mail thread across company domains, counter 23 mails then 6 days | "Ein Termin über Firmengrenzen kostet eine Woche." |
| 5 to 10 s | Four organisations: client with Copilot, consultancy with Claude, IT partner with ChatGPT, external lawyer without agent; walls rise | "Jede Firma hat ihren Agenten. Keiner davon redet mit den anderen." |
| 10 to 16 s | Busy blocks only travel to Rendezvous | "Rendezvous ist der neutrale Tisch. Geteilt werden nur Busy-Zeiten. Kein Kalender verlässt die Firma." |
| 16 to 22 s | Steering committee Thu 19 Nov 10 to 12; Copilot asks "Soll ich für Sie zusagen?"; six votes turn green | "Ein Termin in Minuten. Zugesagt wird nur mit Ihrem OK." |
| 22 to 27 s | Calendar invite, Teams link, agenda with owners | "Einladung, Link, Agenda: erledigt." |
| 27 to 30 s | Logo | "Termine über Firmengrenzen. Direkt in Microsoft Copilot. Mit Claude, ChatGPT oder per Link." |

Room booking is deliberately not shown (v0.4). Render: `python3 marketing/render_video.py promo-b2b-30s.html`

## Elevator pitch (30 s, spoken)
Kennst du das: fünf Leute, ein Termin, vierzig Nachrichten, und am Ende bucht keiner. Heute hat fast jeder einen KI-Agenten, aber Copilot redet nicht mit ChatGPT. Rendezvous ist der neutrale Tisch, an dem sich Agenten aller Anbieter einigen. Jeder teilt nur, wann er busy ist und was ihm wichtig ist; niemand sieht den Kalender der anderen. Rendezvous schlägt faire Optionen vor, alle stimmen ab, und danach ist klar, wer was bucht. Wir starten bei Firmen, die über Unternehmensgrenzen Termine finden müssen, direkt in Microsoft Copilot. Freunde nutzen es gratis über WhatsApp.

## Long pitch (about 3 min, spoken)
1. **Problem (20 s).** Jeder Gruppenplan stirbt im Gruppenchat. Ein Lenkungsausschuss mit drei Firmen braucht im Schnitt Tage an Mails zwischen Assistenzen. Ein Wochenende unter Freunden braucht vierzig Nachrichten, und eine Person macht die ganze Arbeit.
2. **Warum jetzt (30 s).** 2026 hat fast jeder einen persönlichen Agenten. Aber sie leben in geschlossenen Welten: Instinct hat am 5. Oktober Gruppenchats gestartet, funktioniert aber nur mit Instinct. Meta Muse gibt es nur in den USA und Kanada. In Firmen sitzt Microsoft Copilot, beim Kunden vielleicht Claude oder ChatGPT. Die offenen Standards dafür gibt es: MCP und A2A. Was fehlt, ist der neutrale Ort, an dem sich diese Agenten einigen.
3. **Lösung (40 s).** Rendezvous ist dieser Ort. Jeder Agent verbindet sich über MCP, wer keinen Agenten hat, bekommt einen Link. Geteilt werden nur Busy-Zeiten und Wünsche: Budget, Must-haves, Dealbreaker. Ein Algorithmus schlägt faire Optionen vor, optimiert zuerst für die Person, die am schlechtesten wegkommt. Abgestimmt wird in Runden, die aus Ablehnungen lernen. Ein Agent kann nie für seinen Menschen zusagen, ohne zu fragen; das erzwingt der Server. Nach der Einigung bekommt jede Person ihre Aufgaben: Reise, Unterkunft, Kalendereintrag.
4. **Zwei Streams (30 s).** B2B ist das Geschäft: Termine über Unternehmensgrenzen, über Microsoft 365 Copilot ausgerollt, 15 Euro pro Organisator und Monat, Eingeladene zahlen nie. B2C ist der Wachstumsmotor: Freundesgruppen gratis über WhatsApp. Jeder Plan bringt zwei bis zehn neue Leute in Kontakt mit dem Produkt.
5. **Warum wir (20 s).** Wir sind neutral, Microsoft, Meta oder OpenAI können das nicht sein. Datenschutz ist Architektur, nicht Versprechen. Und das Produkt läuft: Version 0.1 ist gebaut und getestet, im Demo einigen sich fünf Agenten von fünf Anbietern in zwei Runden auf einen Trip.
6. **Markt und Risiko (20 s).** Sequoia hat Anfang 2026 in Agent-zu-Agent-Terminfindung investiert, Expedia hat im Juli einen KI-Reiseagenten gekauft. Die Kategorie hat aber auch Gescheiterte. Deshalb entscheiden wir nach sechs Wochen anhand harter Kriterien: wöchentliche Nutzung, Einigung in unter 48 Stunden, Zahlungsbereitschaft.
7. **Ask (15 s).** Wir suchen fünf Pilotpartner, die ihre nächsten firmenübergreifenden Termine über Rendezvous koordinieren. Einrichtung in Ihrem Microsoft-365-Tenant dauert unter einer Stunde.
