/** 여러 줄로 적은 "영상번호 곡이름"을 [{ id, title }] 로 바꾼다 */
const songs = (lines) =>
  lines
    .trim()
    .split("\n")
    .map((line) => {
      const [id, ...title] = line.trim().split(" ");
      return { id, title: title.join(" ") };
    });

/**
 * 홈 '영상 보기'에 나오는 유튜브 재생목록. 공연 하나가 재생목록 하나다.
 *
 * 새 공연 영상이 올라오면 그 종류(shows)의 맨 앞에 한 칸을 넣는다. 맨 앞 공연이 처음에 보인다:
 *   playlistId  유튜브 재생목록 주소의 list= 뒤
 *   videos      한 줄에 하나씩, 영상 주소의 v= 뒤 + 한 칸 띄고 + 곡 이름 (재생목록과 같은 순서로)
 *   cover       처음 보여 줄 장면이 몇 번째 영상인지 (0부터, 안 적으면 첫 영상)
 */
export const VIDEO_GROUPS = [
  {
    id: "dream",
    name: "꿈꾸는배움터",
    shows: [
      {
        year: 2026,
        name: "꿈터 공연",
        playlistId: "PL3ZqUoV1kOJA1UdvqSMUGfN74JigddewD",
        cover: 3,
        videos: songs(`
          fZslnOwNoHg CARNAGE + POP THAT
          -AUgYfVV8LA Bills, Bills, Bills + I'm a Slave 4 U
          uh2IFacuf2o HEY NOW + NOW + FIELD TRIP
          q8u5LcD3lkM LIKE JENNIE (MMA)
          cCJHviuvk5s 잭팟
        `),
      },
      {
        year: 2025,
        name: "꿈터 공연",
        playlistId: "PL3ZqUoV1kOJAhw91enPcFkl2mmS8UfYzN",
        videos: songs(`
          g8qmcJ-p1IY Whiplash
          pQYKa633790 The Feel + Drop It Low + Nonstop
          RxeFPQNglMo Killer + Toxic
          2kKaAwJvkb4 품행제로 + 닐리리맘보
          s1qj1Kx6Cy4 Crayon
        `),
      },
      {
        year: 2024,
        name: "꿈터 공연",
        playlistId: "PL3ZqUoV1kOJDikyRbbOMfPWt-tHnJJefv",
        cover: 4,
        videos: songs(`
          P1MLqkJmN-I Siren + MANIAC
          cPoJgTOHcf8 Intro + SICKO MODE
          ZUGWdEpMy6Y No Man + MONTERO
          Uxems0IUZHc HUMBLE. + VolKno
          3_VshsjiLM8 뱅뱅뱅
        `),
      },
      {
        year: 2023,
        name: "꿈터 공연",
        playlistId: "PL3ZqUoV1kOJAq5CW-wx40gvxFMC0cx5nF",
        cover: 3,
        videos: songs(`
          QUldDdoorfA FEARLESS
          HLJ93yiXudo Whoa! + Enter the Jungle
          FS-QzXYJa7o Summer Renaissance + Dangerous Woman
          RwIShUWRab8 Still Cold / Pathway Private + Dat $tick + Quarterback
          3Gh2oh2YvIk 마지막 인사
        `),
      },
      {
        year: 2022,
        name: "꿈터 공연",
        playlistId: "PL3ZqUoV1kOJCRkYSwgORr9cE2P669d300",
        cover: 3,
        videos: songs(`
          HhyH8InGjQc INDUSTRY BABY + Show Out
          az_nRSJ7mw4 Look At Me + Energy
          loIGz6ZNSb8 Drops + THE NUTS
          vaWb_IrHKu8 So Hot (BLACKPINK Remix)
          4NMnFJL8r2Q Got What You Need + Kiss Kiss
        `),
      },
      {
        year: 2019,
        name: "꿈터 공연",
        playlistId: "PL3ZqUoV1kOJBuzgvin3WiZRfR2KUDehAt",
        cover: 2,
        videos: songs(`
          6TAwzm-SIe4 Lip Gloss
          BIlKJVMCqKU Bouncin' + Welcome to the Party
          TLFrydX4zvY POP/STARS
          3ROQ1mSkrDE Finesse (Remix)
          lRSbPOkEzVo Flipmode
          yHOCuKkq5qg 꿈터 비하인드
        `),
      },
    ],
  },
  {
    id: "festival",
    name: "축제",
    shows: [
      {
        year: 2026,
        name: "한양문화제",
        playlistId: "PLSSrx8rwv7UI",
        cover: 1,
        videos: songs(`
          IQWt9-4gLbw Body To Body + Intro To The Glory
          F0myksuW1ac Unknown Organism + New Riot
          bQJUWdL_N8E LEMONADE
          Aao4llcqdkw MOTIV + Dammn Baby
          qiDbiJcoGhc Very Good
        `),
      },
      {
        year: 2026,
        name: "봄축제",
        playlistId: "PL3ZqUoV1kOJAegnqnNXdP8FDX_HP6vO4E",
        cover: 4,
        videos: songs(`
          g7xTqTNPtWw RUDE!
          WEx3IfVHKbU ALIENZ vs MONSTERZ + SURROUND SOUND
          w7velQ_fgHs TALK TO YOU
          1MIFxk83ZrQ MORE + The Tension
          c93kHZz7O5g VENI VIDI VICI + YIN AND YANG
          gp62StIIU5k 맨정신
        `),
      },
      {
        year: 2025,
        name: "가을축제",
        playlistId: "PL3ZqUoV1kOJCjwKSCA50--KWFObjkmGya",
        cover: 2,
        videos: songs(`
          Ddc6sPPiGz8 WICKED + Famous
          w5a4JkOLk5g Eat Them Apples + We On Go
          BDrUVFaFxkU BIG + WSWF Dance Film
          Dk0NkWNVxGw Do You? + Beggin'
          4CONxbFv2YQ N분의 1
        `),
      },
      {
        year: 2025,
        name: "봄축제",
        playlistId: "PL3ZqUoV1kOJB135DHfm2VtqB8gBgB925k",
        cover: 1,
        videos: songs(`
          o0i2SPpZFKs Like JENNIE
          BbDvOK9sWYI Not Like Us + tv off
          1uA8zYbYLFY Cockiness + S&M
          a3JM0qDKuig m.A.A.d city + Clique
        `),
      },
      {
        year: 2024,
        name: "가을축제",
        playlistId: "PL3ZqUoV1kOJDC1jES-dv_4CWTHICpB6K0",
        cover: 4,
        videos: songs(`
          Ks5UBAH_QXA Armageddon
          d6zb15Yr-mY Style + Start a Riot
          oQg822ZWdMY Trendsetter + RATATA
          R4rv3hwtKpE Swipe + Misfit
          fMovV2EQqY4 Fantastic Baby
        `),
      },
      {
        year: 2024,
        name: "봄축제",
        playlistId: "PL3ZqUoV1kOJDnJuRffVs-Qe29bpD2ZhzV",
        cover: 2,
        videos: songs(`
          IgN8L4Tnxm8 이브, 프시케 그리고 푸른 수염의 아내
          rauNP6kUfsU U TELL ME + BILLIE EILISH
          0iHGf-mvJSY yes, and? + Fly Girl
          vV2b6z_C8rM IT G MA (Remix) + N95
          eHv_vY_Od1Q 얼굴 찌푸리지 말아요
        `),
      },
      {
        year: 2023,
        name: "가을축제",
        playlistId: "PL3ZqUoV1kOJDq57nLDj-J5nGDnKxW8gyT",
        videos: songs(`
          iur1Zextwp4 Neighbors Know My Name + Temporary Lover
          g3m1fo0Gwh0 Hot Tamale + Loyal
          cTgrepjFRik Attention
          Ce9jXpcdMDo 2NE1 Mash Up
          3jDvgg_W9qU 아름다운 밤이야 + 삐딱하게
        `),
      },
      {
        year: 2023,
        name: "봄축제",
        playlistId: "PL3ZqUoV1kOJBNyvp_cLSAKJBXD85kjAH4",
        cover: 1,
        videos: songs(`
          amzrjTzQ6Yo Burn Break Crash
          zsPBMRIcayc Put 'Em In Their Place + Venom
          resVMCgPdb4 Stay This Way
          T8ngQFC87sk Wobbin + Bend Ova
          LPUer4E8C0o 빨리 전화해
        `),
      },
      {
        year: 2022,
        name: "가을축제",
        playlistId: "PL3ZqUoV1kOJDWyDNbjUsgD1caA9kclpF7",
        cover: 5,
        videos: songs(`
          zCSSIWE9ew8 PLAY
          gXKVDjrQNaY No Sunshine
          qukeEnTSJPA Planet Swan + Same Squad
          DrxQiuCygiM London
          6n2f4ISEZ3w Got What You Need + Kiss Kiss
          w1uReWdKIqk Payphone
        `),
      },
      {
        year: 2022,
        name: "봄축제",
        playlistId: "PL3ZqUoV1kOJD3-1TyqzOOa6aytE-1EIzb",
        videos: songs(`
          _jxJmS9cB38 BBIC Guest Show + Jerkdemy Showcase vol.1
          yaVPSQZuu_w DM
          6ygDG8Z5LMU Mirror Mirror + Gucci
          uuQIBz18VEM Girlfriends
          HQe5FOdACu4 Guaya
          36vQApscMoE Permission to Dance
        `),
      },
      {
        year: 2019,
        name: "가을축제",
        playlistId: "PL3ZqUoV1kOJDmfLyAXAcIiA4kA61rHh0K",
        cover: 5,
        videos: songs(`
          ZDxTdyPj7xU 멍청이(twit)
          StV4-6Yr_7A Believer
          mgNU98hHSCI Dis Rap + We Ready
          m3T2k6xPTag YACHT
          MHF14UvKmWw Waiting For You
          F_lUL8x_erw Shut Up and Dance
        `),
      },
      {
        year: 2019,
        name: "봄축제",
        playlistId: "PL3ZqUoV1kOJDnqdanWvOil9aY0dNQYDvs",
        cover: 1,
        videos: songs(`
          Mnri5IWE4no 끄덕이는 노래
          aAaIhznPL3A Ra + 16 Shots
          nPcsPsx9B5Y One Time Comin'
          uauXz4dq2p4 Lazarus (Gawvi Remix)
          1klOUDAZ9mo Just Got Paid
          E4cHddfRZwc 호랑나비
        `),
      },
      {
        year: 2018,
        name: "가을축제",
        playlistId: "PL3ZqUoV1kOJAvfMBJhOxfEN-3IQESX0pr",
        cover: 3,
        videos: songs(`
          PE4e8KOWZ_g Kiss the Sky
          f61r3wMpawM Yeah!
          HdVMe_oTNdk HUMBLE. + Marvin & Chardonnay
          Fr___vHscFM Sriracha
          DrHOcb3-1F8 Boys and Girls
          r_799T7g6qA Problem
        `),
      },
      {
        year: 2018,
        name: "봄축제",
        playlistId: "PL3ZqUoV1kOJBfbS58wSvLUNHt6WUt04M4",
        cover: 2,
        videos: songs(`
          MdGXuCH5fIE Snap Your Fingers
          LRzkB2axpG8 Love on the Brain
          D8bEs94jzog What is Love?
          gZOldeIQYbY 거침없이
          adrDEiN5ih4 Whiplash
          qdUPrg6eTn4 봄축제 비하인드
          CSJ6Sy6O-Yw Whiplash (side ver.)
          bhcQh3TMKaE Snap Your Fingers (side ver.)
        `),
      },
      {
        year: 2017,
        name: "가을축제",
        playlistId: "PL3ZqUoV1kOJB5w6UqxoJ-6AB0pRtPHSxR",
        videos: songs(`
          QFCK65Ml8nw Artist + Happy
        `),
      },
      {
        year: 2017,
        name: "봄축제",
        playlistId: "PL3ZqUoV1kOJD_V2RhhQHd0eipaXyAGe8L",
        videos: songs(`
          HO6iaajUPIs Good Times Roll
          bn-mRzWnojE Yoncé + Toxic + Waack of the World
          j_Ss6vWjrsI Me Too
          YzpBpr5rImo YESTERDAY
          dnSOKNxjZAA Show Yourself + 스펀지밥 리믹스
          ji9F_4q1UfY WEE WOO
          gRzQBB4VLEY Gangsta's Paradise + 멘붕
        `),
      },
    ],
  },
  {
    id: "concert",
    name: "정기공연",
    shows: [
      {
        year: 2025,
        name: "만취월장",
        playlistId: "PL3ZqUoV1kOJA0R3AEHMmUn7J-aapfTEIy",
        cover: 2,
        videos: songs(`
          8BK4EOVun0E FOCUS
          fuBMNWXo5VE ABCD
          jqTwhIqosgs NO DOUBT + FEVER
          bX9apJYfuZ4 神메뉴
          eNNvw0L00bE SURF
          uDnAR5sYZCI LIGHT THE FUSE
          RCk8ucwsXUU EROTIC ELECTRONIC
          Dx08Pb_wI1g UP + RED EYE
          SYuTSEdlDKI LOVE ON THE FLOOR + STANDING NEXT TO YOU
          fLbNSRnmyT4 책방오빠 문학소녀
          doN79huBtfM STYLE
          afvhfHlZk0E SPAGHETTI
          WACMg3Jx5Vk GO F**K YOURSELF + RED LIGHTS
          -ex0PGwWKUw POP THAT + ANXIETY KILLS
          FnSOg9ehWfk 빌려온 고양이
        `),
      },
      {
        year: 2024,
        name: "MANCHXLLIN'",
        playlistId: "PL3ZqUoV1kOJBSwu-U-UAYvXM70gbvaR3p",
        cover: 7,
        videos: songs(`
          cN2d-WqkC0g Supersonic
          knp2idoXwW0 Vossi Bop
          Dna08qurXEk Buss Down + FTF
          neA7-x_QC4E Beat for MANCHUI + Standing On The Block
          lVkTwsPZEIQ Igloo
          pTlTPV3dusQ Tambourine
          o5JkhHCMEzs Joy
          GXkK2UURXAo Alphas
          30Kb7INUZzs SHOW YOU CAN + LIT
          twOQgRuavo0 UP
          JmTF6ZAk3GA Violet
          EYYFrB8A7_c Hrs & Hrs + Unholy
          0embV9rMGhM Young Boss 2.0 + Grimey Thirsty
          QHwVG-kpFVA Supernatural
          C__Jmvih7Qw WORK
          0oLekNN3_XI Dance Now + Momma I Hit A Lick
          _lCzerqOqRc 내일에서 기다릴게
        `),
      },
      {
        year: 2023,
        name: "A11-ROUND",
        playlistId: "PL3ZqUoV1kOJD3W0efQlO08-YU_nr_OxxZ",
        videos: songs(`
          n_JZgYwzIr0 Mantra + Bang
          0AGiDXyNTuo Cherry Bomb
          pengTWZVf3I Sax Fifth Avenue
          xbgBt-mz5e4 Super Shy
          Ib6xB5nJchQ 10 Minutes
          qkSJWtcj3pA Tomboy
          fu9xmrUjN4k Fill The Void
          gMCwrqw1mpg Pose + Pose (Salva Remix)
          rI1ryO2U1jw Off The Record
          un9xA87y6eU Baddie
          QuRFflhSClc EZ
          US5Xp_rpIvg Pump It Up
          IWZBxNVMHCo Bubblin
          ds2kA5ugavg You & Me
          igAUQYXa9aQ 6XENSE UnFdie
          ZNRkKgNZ9bc KIDDING
          ax_EIIMGa0c Bambi
          7sr-yk-M-uI 엘리베이터
          fauRDA0qI7c Baggy Jeans
          fAVs1dDmeyM 6XENSE Re:NewaL PARTY
          6fvaEVJzT_0 Money Float + Kream
          HcTbYurKPks Talk that Talk
        `),
      },
      {
        year: 2022,
        name: "X-DINARY",
        playlistId: "PL3ZqUoV1kOJCxOHT8wsYReddv0X4CnveZ",
        videos: songs(`
          hRr1Aaihi-E Blue Flame
          LOxb3xFJJMc Toast
          01pBvk0nO7E Me and My Broken Heart
          uX4_J-L1xcQ Heard It All Before
          VPjZlZJ8Q_Q Run It!
          JFRJWZ5guPA MUSHROOM CHOCOLATE
          b-LcsYijGWU 일곱 번째 감각
          yILhAKUpoco Rush Hour
          ML6_ntDlDY0 Back It Up + Astronaut In The Ocean
          eTugYPa89SY Another You
          Yoyl_UOrDGM 만취 x DOH Special Stage
          _iWwr3hsuOY Pretty Savage
          j-jxrTdnRWo Sorry Not Sorry
          W7l_89l-LAQ 90's Love
          kaVbgdJAnaQ 탐이 나
          fHpyYa3sp4k ANTIFRAGILE
          bK1qxHncSF8 OVERZONE
          YRTpgOEAJHs 숙취 Special Stage
          GJ2C_44qJuM Memphis, Pt. 2
          8TAmsheoVdk PURE/HONEY
          obiYN9Ey9WI PASS OUT
          TNuCyr3r1gY TNF
        `),
      },
      {
        year: 2021,
        name: "NO BREAK",
        playlistId: "PL3ZqUoV1kOJD24ebxMoD5h5UrO0N90AnR",
        cover: 18,
        videos: songs(`
          icrzNPnyw6I Queendom
          avVFrOd5ioo High Hopes
          f676NakbhTs Kiss Me More
          o6nE09GvDR8 놀이 (Naughty)
          6Q5Kf6gZ_lI Crown
          fC7AsWFoxvo Toxic
          1YtpbnacVvM Jerkdemy Showcase vol.1
          BQ97cR99QPY Crazy Over You
          _LFSey1Qids Stronger
          RD-xVe44WWE Waiting
          F1NXC0FrVDw 요즘것들
          SXFYRVTy3b4 Take Me Down
          4HGwnOhYNw4 LOCO
          2HaU8RvuOaI Eat You Up + Better
          UqRZtCtCzJE Slumber Party
          drpBd2Gp4lI BOLA REBOLA
          Iul_i8_uYsg Light It Up
          OBDnbVDGlYM Up to You
          LKgubKRC5EM Cold Blooded
          WBDGJsos4UU Birthday
          Q3cYnsggRAg Stolen
        `),
      },
      {
        year: 2019,
        name: "정기공연",
        playlistId: "PL3ZqUoV1kOJDwjunoAkC0lngWhfsg16tI",
        cover: 14,
        videos: songs(`
          oZVfQmkjdzA 불꽃놀이
          OYKZWBVfQW0 Sucker
          GSQdyqBaJ-A 21
          v9L9lqWG4pM I.F.L.Y.
          XixdxVXBcAU Red Sun
          kV7KdO-ffAs Left to Right
          aLBhT9ife90 Play
          QTj7Ur1yy-I Dangerous Woman
          z-6MR_eRNdg 몸
          H1NH0fP9-hU CIRCLE
          Nv1RAeT2Zfk Freaky Friday
          sLyBjz4Ba-o V
          P0uuw1aZ2lU What's Up Danger
          z4f0J-HlwPg Moi
          -tOnqPvklww bad guy
          0ykCVpVJkFM Pure Water
          00cJxP_XfJE Feel Special
          BHz7p5fDrtg SWISH
          iEWES0V2ems Without Me
          2J7MausBY-c Señorita
          5zyNHyQeCxk Got Your Love
          C-E3Pc8OvBI Lonely
          gLksIEBjynI Waiting For You
        `),
      },
      {
        year: 2018,
        name: "정기공연",
        playlistId: "PL3ZqUoV1kOJAOsCq1bluVt-uYK4uUuhYa",
        videos: songs(`
          GZ6uD6WaexA 1+1=0
          gNWzCHk5zt8 SHOW
          k0t326PFwQQ We Go Up
          QH3k9SyQVm4 Trust Fund Baby
          z34DlfHBfsQ 한(一)
          uJZpgVE0rlw Baby Don't Stop
          EZPdOrbHyio Good Time
          eCWDwMJ7nLM Yoncé
          lYlCmAY7kGI Dance The Night Away
          gzaR5vBLHOE God is a woman
          VkrY-NZZtBc Rumor
          xfJFLer8I1s Adderall
          9v6m_H0q07Y Loyalty
          MQgvrEO2wGw Marvin & Chardonnay
          PqJrQjBDXp0 Whiplash
        `),
      },
    ],
  },
];
