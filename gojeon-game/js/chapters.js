/* ============================================================
   원작 잇기 — 장면 표지(장회 제목)와 원작 소개
   선생님이 자유롭게 고쳐 쓰셔도 되는 파일입니다.
   · title  : 장면이 바뀔 때 TV에 크게 뜨는 제목 (고소설 장회 제목처럼)
   · note   : 그 아래 작게 뜨는 원작 줄거리 한 줄
   · quote  : 원문 구절을 넣고 싶으면 따옴표 안에 적으세요. 비워 두면 안 나옵니다.
              예) quote: "시르렁 실근 톱질이야", from: "〈흥보가〉 박타령"
   ============================================================ */
(function () {
  const CH = {
    heungbu: {
      seal: "興夫", work: "흥부전",
      source: {
        line: "〈흥부전〉에서 빌려 온 게임",
        plot: "욕심 많은 형 놀부는 부모의 재산을 혼자 차지하고 착한 아우 흥부를 내쫓는다. 가난한 흥부는 다리가 부러진 제비를 고쳐 주고, 제비가 물어 온 박씨에서 금은보화를 얻는다. 이를 샘낸 놀부는 일부러 제비 다리를 부러뜨렸다가 박에서 쏟아진 재앙에 가산을 잃는다.",
        map: [["흥부처럼 나누기", "🤝 나눔"], ["놀부처럼 빼앗기", "💰 욕심"], ["곳간 문 걸어 잠그기", "🔒 비축"], ["다친 제비를 어떻게 하느냐", "🐦 2년 뒤 박으로 돌아옴"]],
      },
      years: [
        { title: "흥부네 마을에 첫 봄이 오다", note: "놀부는 부모의 재산을 홀로 차지하고 아우 흥부를 내쫓았다." },
        { title: "처마 밑에 제비가 깃들다", note: "흥부는 구렁이에게 쫓겨 떨어진 새끼 제비의 다리를 정성껏 싸매 주었다." },
        { title: "제비가 박씨를 물고 돌아오다", note: "이듬해 봄, 강남 갔던 제비가 박씨 하나를 물어 흥부의 마당에 떨어뜨렸다." },
        { title: "박 넝쿨이 지붕을 덮다", note: "흥부네 박에서는 쌀과 금은보화가 끝없이 쏟아져 나왔다." },
        { title: "놀부, 아우의 소문을 듣다", note: "흥부가 부자가 되었다는 말을 들은 놀부는 그 까닭을 캐물었다." },
        { title: "곳간 문을 두고 인심이 갈리다", note: "놀부는 흥부를 흉내 내어 일부러 제비 다리를 부러뜨렸다." },
        { title: "장터에 오간 약속, 지켜질 것인가", note: "놀부의 박에서는 보물 대신 갖가지 재앙이 쏟아져 나왔다." },
      ],
      last: { title: "마지막 해 — 박이 영글다", note: "흥부의 박과 놀부의 박은 무엇이 갈랐을까?" },
      end: { sup: "결말", good: "인심 좋은 마을이 되었소", bad: "인심 메마른 마을이 되었소", note: "〈흥부전〉은 착한 흥부가 복을 받는다고 말한다. 우리 마을의 결말은 어땠는가?" },
    },
    indang: {
      seal: "沈淸", work: "심청전",
      source: {
        line: "〈심청전〉에서 빌려 온 게임",
        plot: "눈먼 아버지 심 봉사가 눈을 뜨게 해 준다는 말에 공양미 삼백 석을 약속하자, 딸 심청은 인당수에 바칠 제물을 찾던 남경 뱃사람들에게 몸을 판다. 인당수에 몸을 던진 심청은 용왕의 도움으로 연꽃에 실려 돌아와 왕후가 되고, 맹인 잔치에서 아버지를 만나니 아버지가 눈을 뜬다.",
        map: [["남경 뱃사람들의 배", "우리 반 전체"], ["인당수의 험한 물길", "항해 5구간"], ["제물을 바라는 인당수의 거친 물결", "선원인 척 숨은 물귀신"], ["모든 것을 알면서도 말할 수 없는 사람", "심청"]],
      },
      roles: { sup: "출항 전야", title: "남경 뱃사람들, 인당수로 떠나다", note: "심청은 공양미 삼백 석에 몸을 팔아 남경 뱃사람들을 따라나섰다." },
      legs: [
        { title: "닻을 올리고 포구를 떠나다", note: "뱃사람들은 인당수를 무사히 건너려면 제물을 바쳐야 한다고 믿었다." },
        { title: "황해 바다에서 서로를 의심하다", note: "배 위의 누구도 심청의 속마음을 알지 못했다." },
        { title: "안개 속에 그림자가 어른거리다", note: "심청은 두고 온 눈먼 아버지를 생각하며 눈물을 삼켰다." },
        { title: "용궁 물길에 배가 흔들리다", note: "물길이 험해질수록 뱃사람들의 마음도 흔들렸다." },
        { title: "인당수가 눈앞에 다가오다", note: "마침내 배는 인당수에 이르렀다." },
      ],
      storms: [
        { title: "인당수에 풍랑이 일다", note: "심청은 아버지를 생각하며 인당수 깊은 물에 몸을 던졌다." },
        { title: "다시 바다가 성을 내다", note: "뱃사람들은 바다가 노하면 제물을 바쳐야 한다고 믿었다." },
        { title: "마지막 풍랑 앞에 서다", note: "심청은 뱃머리에 올라 아버지가 눈을 뜨기를 빌었다." },
      ],
      assassin: { sup: "인당수", title: "물귀신들이 심청을 찾다", note: "원작에서 인당수에 몸을 던진 심청은, 효성에 감동한 용왕이 연꽃에 태워 세상으로 돌려보냈다." },
      end: { sup: "결말", good: "배는 인당수를 건넜소", bad: "물귀신이 배를 삼키다", note: "연꽃에서 나온 심청은 왕후가 되어 아버지를 다시 만났고, 아버지는 눈을 떴다." },
    },
    bak: {
      seal: "瓢", work: "흥부전",
      source: {
        line: "〈흥부전〉 놀부 박 대목에서 빌려 온 게임",
        plot: "흥부가 박을 타서 부자가 되었다는 말을 들은 놀부는 일부러 제비 다리를 부러뜨렸다가 고쳐 주고 박씨를 얻는다. 그러나 놀부의 박에서는 금은보화 대신 상전, 걸인 떼, 왈짜, 장비, 똥줄기 같은 재앙이 줄줄이 나와 놀부는 가산을 모두 잃는다. (박에서 나오는 것은 이본마다 조금씩 다르다.)",
        map: [["놀부의 박", "박 더미 (보물과 재앙이 섞임)"], ["박 하나 더 타 볼까", "🪚 더 탄다"], ["이쯤에서 그만두기", "🏠 집에 간다"], ["놀부 박의 재앙", "같은 재앙 두 번이면 날벼락"]],
      },
      days: [
        { title: "놀부, 제비 다리를 부러뜨리다", note: "놀부는 흥부를 흉내 내어 일부러 제비 다리를 부러뜨렸다가 싸매 주었다." },
        { title: "놀부, 또 박을 타다", note: "첫 박에서 재앙을 만나고도 놀부는 다음 박에는 보물이 있으리라 믿었다." },
        { title: "놀부, 그래도 박을 타다", note: "놀부의 박에서는 보물 대신 갖가지 재앙이 쏟아져 나왔다." },
        { title: "놀부의 곳간이 비어 가다", note: "박을 탈 때마다 놀부의 재산은 줄어들었다." },
      ],
      last: { title: "놀부, 마지막 박 앞에 서다", note: "그만둘 것인가, 한 번 더 탈 것인가." },
      end: { sup: "결말", title: "박타기가 끝났소", note: "박마다 재앙을 만난 놀부는 끝내 가산을 모두 잃었다." },
    },
    letter: {
      seal: "雲英", work: "운영전",
      source: {
        line: "〈운영전〉에서 빌려 온 게임",
        plot: "세종의 셋째 아들 안평대군의 궁 수성궁에는 글재주가 뛰어난 궁녀들이 갇혀 살았다. 궁녀 운영은 수성궁에 드나들던 선비 김진사와 사랑에 빠져, 대군의 눈을 피해 몰래 편지와 시를 주고받는다. 그러나 둘의 사랑은 끝내 드러나고 비극으로 끝난다.",
        map: [["몰래 주고받는 편지", "우리 편 낱말 카드"], ["속뜻을 숨긴 시 한 구절", "한 낱말 힌트"], ["안평대군의 눈", "안평대군 카드 (열면 패배)"], ["편지를 쓰는 사람", "출제자"]],
      },
      rounds: [
        { title: "수성궁 담장 너머로 편지가 오가다", note: "안평대군의 궁녀 운영은 김진사와 남몰래 편지를 주고받았다." },
        { title: "한 구절 시에 마음을 숨기다", note: "운영과 김진사는 남이 읽어도 모르게 시에 마음을 담았다." },
        { title: "안평대군의 눈을 피하라", note: "대군은 궁녀들이 바깥사람과 어울리는 것을 엄히 막았다." },
      ],
      end: { sup: "결말", assassin: ["안평대군의 눈에 들키다", "편지가 대군의 손에 들어가다", "담장 밑에서 발각되다"],
        win: ["{팀}이 편지를 모두 찾다", "{팀}의 마음이 담장을 넘다", "{팀}, 마지막 편지를 펼치다"], note: "둘의 사랑은 끝내 수성궁 담장을 넘지 못했다." },
    },
    tokki: {
      seal: "兎", work: "토끼전",
      source: {
        line: "〈토끼전〉에서 빌려 온 게임",
        plot: "용왕이 병이 들자 토끼의 간이 약이라는 말이 나온다. 자라는 육지로 나가 벼슬과 부귀를 미끼로 토끼를 꾀어 용궁으로 데려온다. 간을 내놓을 처지가 된 토끼는 '간을 육지에 두고 왔다'고 둘러대고, 그 말을 믿은 용왕 덕에 뭍으로 돌아가 달아난다.",
        map: [["토끼의 그럴듯한 거짓말", "📣 허세 부르기"], ["거짓말을 알아채는 눈", "🙅 거짓말이오!"], ["남의 속을 알 수 없는 용궁", "다른 무리 조개는 안 보임"], ["무엇이든 되는 토끼 간", "🫀 아무것으로나 세는 조개"]],
      },
      rounds: [
        { title: "용궁에 잔치가 열리다", note: "용왕이 병이 들자, 토끼의 간이 약이 된다는 말이 나왔다." },
        { title: "자라, 육지로 길을 떠나다", note: "자라는 토끼를 데려오겠다며 홀로 육지로 나섰다." },
        { title: "토끼, 꾐에 빠지다", note: "자라는 벼슬과 부귀를 내세워 토끼를 꾀어 용궁으로 데려왔다." },
        { title: "'간은 육지에 두고 왔소'", note: "간을 내놓을 처지가 된 토끼는 간을 육지에 두고 왔다고 둘러댔다." },
        { title: "용왕, 토끼의 말에 솔깃하다", note: "용왕은 토끼의 말을 믿고 간을 가져오라며 토끼를 뭍으로 돌려보냈다." },
        { title: "토끼, 뭍에 올라 달아나다", note: "뭍에 오른 토끼는 자라를 비웃으며 숲속으로 달아났다." },
        { title: "자라, 빈손으로 탄식하다", note: "토끼를 놓친 자라는 용왕을 볼 낯이 없다며 탄식했다." },
        { title: "잔치가 끝나 가다", note: "토끼의 꾀와 자라의 충성, 어느 쪽에 마음이 가는가?" },
      ],
      end: { sup: "결말", title: "잔치가 끝났소", note: "토끼는 꾀로 목숨을 건졌고, 자라는 충성을 다했으나 뜻을 이루지 못했다." },
    },
    heosaeng: {
      seal: "許生", work: "허생전",
      source: {
        line: "〈허생전〉에서 빌려 온 게임 (박지원)",
        plot: "남산 아래 가난한 선비 허생은 아내의 원망을 듣고 글공부를 그만둔 채 한양 갑부 변씨에게 만 냥을 빌린다. 안성에서 과일을, 제주에서 말총을 모조리 사들여 값을 열 배로 올리고 큰돈을 번다. 허생은 이 일로 나라 경제가 얼마나 허약한지 깨닫고 탄식한다.",
        map: [["변씨에게 빌린 만 냥", "장날마다 받는 밑천 100냥"], ["안성 과일 · 제주 말총", "🍐 과일 · 🐴 말총 · 🧂 소금 · 🧵 비단"], ["물건을 모조리 사들이기", "👑 매점 (이익 1.5배)"], ["장터에 도는 말", "📢 소문 · 🤫 귀띔"]],
      },
      days: [
        { title: "남산 묵적골 선비, 책을 덮다", note: "허생은 십 년을 기약하고 글을 읽다가, 칠 년 만에 아내의 원망을 듣고 집을 나섰다." },
        { title: "변씨에게 만 냥을 빌리다", note: "허생은 한양 갑부 변씨를 찾아가 처음 보는 사이에 만 냥을 빌렸다." },
        { title: "안성 장터의 과일이 동나다", note: "허생은 안성에서 과일을 모조리 사들였고, 과일 값은 열 배로 뛰었다." },
        { title: "제주 말총이 바닥나다", note: "허생은 제주에서 말총을 모두 사들였고, 망건 값이 열 배로 올랐다." },
        { title: "빈 섬에 사람들을 데려가다", note: "허생은 도적들을 데리고 빈 섬으로 들어가 농사를 짓게 했다." },
        { title: "변씨에게 십만 냥을 갚다", note: "허생은 변씨에게 십만 냥을 갚고, 자신은 다시 가난한 선비로 돌아갔다." },
      ],
      end: { sup: "결말", title: "장이 모두 파했소", note: "허생은 고작 만 냥으로 온 나라의 물건값이 흔들린다며 나라의 허약함을 탄식했다." },
    },
    pihwa: {
      seal: "朴氏", work: "박씨전",
      source: {
        line: "〈박씨전〉에서 빌려 온 게임",
        plot: "박씨 부인은 얼굴이 흉하다는 까닭으로 남편 이시백에게 박대를 받으며 후원의 피화당에 머문다. 허물을 벗고 아름다워진 박씨 부인은 병자호란이 일어나자 피화당에 심어 둔 나무로 진을 치고, 쳐들어온 청나라 장수 용골대 형제를 도술로 물리친다.",
        map: [["피화당에 나무로 친 진", "🌳 지키는 편"], ["피화당을 노린 용골대", "⚔️ 쳐들어가는 편"], ["어느 문을 막고 어느 문을 칠까", "병사 나눠 보내기"], ["진법의 힘", "병사 수가 같으면 지키는 편이 차지"]],
      },
      rounds: [
        { title: "피화당에 나무를 심어 진을 치다", note: "박씨 부인은 후원에 피화당을 짓고 갖가지 나무를 심어 두었다." },
        { title: "오랑캐 군사가 한양에 이르다", note: "병자년, 청나라 군사가 압록강을 건너 한양까지 밀려왔다." },
        { title: "용율대, 피화당에 뛰어들다", note: "용골대의 아우 용율대는 피화당에 뛰어들었다가 박씨 부인의 몸종 계화의 칼에 목숨을 잃었다." },
        { title: "용골대, 아우의 원수를 갚으려 하다", note: "아우의 죽음을 안 용골대는 군사를 몰아 피화당을 에워쌌다." },
        { title: "불길을 되돌리다", note: "박씨 부인은 오랑캐가 지른 불을 도술로 되돌려 보냈다." },
        { title: "오랑캐 장수가 무릎을 꿇다", note: "용골대는 박씨 부인 앞에 무릎을 꿇고 목숨을 빌었다." },
      ],
      end: { sup: "결말", title: "싸움이 끝났소", note: "〈박씨전〉은 실제 전쟁의 패배를 박씨 부인의 승리로 다시 써서 백성의 한을 달랬다." },
    },
  };

  /* 지금 상태에 맞는 장면 표지 — {key, sup, title, note, quote, from} 또는 null */
  function chapter(g, st) {
    const C = CH[g]; if (!C || !st) return null;
    const w = `〈${C.work}〉`;
    const pick = (arr, i) => arr[Math.min(i, arr.length - 1)];
    const out = (key, sup, x, title) => Object.assign({ key, sup, title: title || x.title, note: x.note ? w + " " + x.note : "" }, x.quote ? { quote: x.quote, from: x.from || w } : {});
    if (g === "heungbu") {
      if (st.phase === "year" && st.step === "market") {
        const Y = st.years || 6, y = st.year;
        const x = y === Y - 1 ? C.last : pick(C.years, y);
        return out("y" + y, `제 ${y + 1} 년` + (st.event ? ` · ${st.event.n}` : ""), x);
      }
      if (st.phase === "end") { const need = (window.APP && APP.games.heungbu && APP.games.heungbu.R.villageNeed) || 0.45; const good = !!st.villageSlots && st.villageShares / st.villageSlots >= need; return out("end", C.end.sup, C.end, good ? C.end.good : C.end.bad); }
    }
    if (g === "indang") {
      if (st.phase === "roles") return out("roles", C.roles.sup, C.roles);
      if (st.phase === "propose" && st.rejects === 0) return out("leg" + st.leg, `제 ${st.leg + 1} 구간`, pick(C.legs, st.leg));
      if (st.phase === "storm") { const k = st.results.filter((x) => !x).length - 1; return out("storm" + st.leg, "풍랑", pick(C.storms, Math.max(0, k))); }
      if (st.phase === "assassin") return out("assassin", C.assassin.sup, C.assassin);
      if (st.phase === "end") return out("end", C.end.sup, C.end, st.winner === "crew" ? C.end.good : C.end.bad);
    }
    if (g === "bak") {
      if (st.phase === "dayStart") { const x = st.day >= st.days ? C.last : pick(C.days, st.day - 1); return out("d" + st.day, `제 ${st.day} 일`, x); }
      if (st.phase === "end") return out("end", C.end.sup, C.end);
    }
    if (g === "letter") {
      if (st.phase === "clue" && st.log && !st.log.length) return out("r" + st.round, `제 ${st.round} 회`, pick(C.rounds, st.round - 1));
      if (st.phase === "end") {
        const T = ["운영 편", "김진사 편"];
        const r = st.round - 1;
        return out("e" + st.round, `제 ${st.round} 회 결말`, C.end, st.reason === "assassin" ? pick(C.end.assassin, r) : pick(C.end.win, r).replace("{팀}", T[st.winner] || ""));
      }
    }
    if (g === "tokki") {
      if (st.phase === "turn" && st.log && !st.log.length) return out("r" + st.round, `제 ${st.round} 판`, st.round >= st.rounds ? C.rounds[C.rounds.length - 1] : pick(C.rounds, st.round - 1));
      if (st.phase === "end") return out("end", C.end.sup, C.end);
    }
    if (g === "heosaeng") {
      if (st.phase === "buy") return out("d" + st.day, `${st.day}번째 장날`, st.day >= st.days ? C.days[C.days.length - 1] : pick(C.days, st.day - 1));
      if (st.phase === "end") return out("end", C.end.sup, C.end);
    }
    if (g === "pihwa") {
      if (st.phase === "deploy") return out("r" + st.round, `제 ${st.round} 판`, st.round >= st.rounds ? C.rounds[C.rounds.length - 1] : pick(C.rounds, st.round - 1));
      if (st.phase === "end") return out("end", C.end.sup, C.end);
    }
    return null;
  }
  /* 규칙 설명 맨 앞 장: 원작 속 장면 */
  function sourceSlide(g) {
    const C = CH[g]; if (!C || !C.source) return null;
    const S = C.source;
    return { t: `<span class="seal">${C.seal.split("").join("<br>")}</span>${S.line}`, b: `<p class="srcplot">${S.plot}</p>
      <table class="srcmap"><tr><th>원작에서는</th><th></th><th>게임에서는</th></tr>${S.map.map(([a, b]) => `<tr><td>${a}</td><td class="muted">→</td><td><b>${b}</b></td></tr>`).join("")}</table>` };
  }
  window.APP_CH = { CH, chapter, sourceSlide };
})();
