#!/bin/bash
# Denemeyi en çok 16 dakika çalıştırır ve sonucu, öykünücünün kapanmasını beklemeden, deneme dalına gönderir.
API=$1; timeout -k 10 960 node android/test/dene.mjs dene.apk cikti "$API"; D=$?
[ $D = 124 ] && echo "SÜRE DOLDU" >> cikti/kayit.txt
( cd cikti && rm -rf .git && git init -q -b "deneme-$API" && git config user.name android-botu && git config user.email BaranKaplan35@users.noreply.github.com && git add -A && git commit -qm "Deneme $GITHUB_SHA" --allow-empty && git push -qf "https://x-access-token:$TOKEN@github.com/$GITHUB_REPOSITORY.git" "deneme-$API" )
exit $D
