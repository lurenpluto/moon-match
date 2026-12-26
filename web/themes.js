"use strict"

const MoonThemes = (() => {
  const key = "moon-match.ambience.v1"
  const classic = { id: "classic", title: "月光原味", song: "窗边的华尔兹", badge: 0 }
  const christmas = {
    id: "christmas", title: "圣诞烤坊", song: "驯鹿来敲门", badge: 1,
    active: (date) => date.getMonth() === 11,
    room: "christmas-room", lights: true,
    names: ["草莓拐杖糖", "牛奶雪人", "黄油铃铛", "蓝莓雪球", "薄荷树", "姜饼驯鹿"],
    clips: [
      [98, 24, 398, 473], [573, 1, 366, 505], [1036, 20, 407, 476],
      [74, 517, 398, 494], [544, 515, 420, 502], [1028, 530, 465, 486],
    ],
    colors: [
      ["#b6eee2", "#74bfb9", "#216865", "#ffefbf"],
      ["#c8e8ff", "#91bdd8", "#345879", "#fff6dd"],
      ["#ffe6cf", "#ecb99d", "#984639", "#fff6cf"],
      ["#d1efc9", "#86c2a8", "#286659", "#fff3bb"],
    ],
    lines: {
      0: "雪人想吃夹心包，再送它一根拐杖糖吧！",
      1: "挂上铃铛和蓝莓雪球，点亮回家的路！",
      2: "薄荷树下，给小雪人留一个热乎乎的包。",
      3: "姜饼驯鹿的铃铛掉进背篓里啦！",
      4: "把彩糖对折，给两棵小树系上蝴蝶结。",
      5: "最后一炉，送给还在雪地里赶路的客人。",
      19: "拐杖糖和雪球各一半，月光也要平分！",
      20: "只露出半截的拐杖糖也被奶油粘住啦！",
    },
  }
  function newYear(date) {
    if (date.getFullYear() === 2027) return date.getMonth() === 1 && date.getDate() >= 5 && date.getDate() <= 20
    try {
      const lunar = new Intl.DateTimeFormat("en-u-ca-chinese", { month: "numeric", day: "numeric" })
      if (lunar.resolvedOptions().calendar !== "chinese") return false
      const day = (d) => {
        const parts = Object.fromEntries(lunar.formatToParts(d).map((p) => [p.type, p.value]))
        return parts.month === "1" ? Number(parts.day) : 0
      }
      const today = day(date)
      return today ? today <= 15 : day(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) === 1
    } catch { return false }
  }
  const spring = {
    id: "spring", title: "灯火团圆夜", song: "提灯过小桥", badge: 0, active: newYear,
    room: "spring-room", lights: true, music: "music/spring.mp3",
    names: ["福袋豆沙包", "玉兔奶黄包", "金元宝酥", "梅花芋酥", "翡翠蜜枣粽", "虎头橘饼"],
    clips: [
      [43, 23, 444, 476], [544, 21, 430, 480], [1016, 113, 498, 350],
      [36, 540, 451, 440], [518, 540, 479, 440], [1022, 548, 476, 439],
    ],
    colors: [
      ["#b8f1e1", "#82cbc6", "#096764", "#fff0ba"],
      ["#ffdfde", "#ecafa6", "#ad3945", "#ffe8aa"],
      ["#ffebbc", "#ffd6a3", "#ad5329", "#fffad9"],
      ["#cedeef", "#99bce2", "#44548c", "#fff4ca"],
    ],
    lines: {
      0: "福袋里藏着豆沙，小兔肚里藏着奶黄！",
      1: "新年的第一炉，要有梅花和金元宝。",
      2: "咬开一只蜜枣粽，甜甜蜜蜜一整年！",
      3: "给虎头饼烤上三道巧克力花纹吧。",
      4: "把点心对折，送给街坊一对好彩头。",
      5: "把刚烤好的年礼带回去，趁热吃吧！",
      19: "梅花一朵，福袋一双，月亮分你一半。",
      20: "福袋裹了一层奶油，藏得再好也能找到。",
    },
  }
  const all = [classic, christmas, spring]
  const artwork = all.filter((theme) => theme.clips).flatMap((theme) => [theme.id, theme.room]).concat("spring-gifts")
  function choose(choice, date = new Date()) {
    return all.find((theme) => choice === "auto" ? theme.active?.(date) : theme.id === choice) ?? classic
  }
  function read(device) {
    let data
    try { data = JSON.parse((device ?? localStorage).getItem(key)) } catch {}
    const choice = all.some((t) => t.id === data?.choice) ? data.choice : "auto"
    const v = data?.volume
    return { choice, volume: Number.isInteger(v) && v >= 0 && v <= 100 ? v : 40 }
  }
  function write(settings, device) {
    try { (device ?? localStorage).setItem(key, JSON.stringify(settings)) } catch {}
  }
  return { all, artwork, classic, choose, read, write }
})()

if (typeof module !== "undefined") module.exports = MoonThemes
