#!/usr/bin/env bash
# REST walkthrough with curl + jq. Start the server first: npm start
set -euo pipefail
B=${B:-http://localhost:8787}
R=$(curl -s -X POST $B/api/c -H 'content-type: application/json' -d '{
  "title":"Team dinner","kind":"meetup","window":{"from":"2026-11-02","to":"2026-11-06"},
  "duration":{"unit":"hours","value":2.5},"dailyHours":{"from":"18:00","to":"23:00"},
  "options":[{"title":"Trattoria Sole","location":"Wien","tags":["italian"]},{"title":"Ramen Bar","location":"Wien","tags":["japanese"]}],
  "expectedParticipants":2,"organizer":{"name":"David"}}')
ID=$(echo "$R" | jq -r .links.coordinationId); CODE=$(echo "$R" | jq -r .links.inviteCode); T1=$(echo "$R" | jq -r .token)
T2=$(curl -s -X POST $B/api/c/$ID/join -H 'content-type: application/json' -d "{\"code\":\"$CODE\",\"name\":\"Anna\"}" | jq -r .token)
curl -s -X PUT $B/api/c/$ID/constraints -H "authorization: Bearer $T1" -H 'content-type: application/json' -d '{"busyDates":["2026-11-02"]}' > /dev/null
curl -s -X PUT $B/api/c/$ID/constraints -H "authorization: Bearer $T2" -H 'content-type: application/json' -d '{"dealbreakers":["japanese"]}' | jq '.view.round.proposals[] | {id, startDate, startTime, option: .option.title, reasons}'
