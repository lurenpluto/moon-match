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
  const all = [classic, christmas]
  const artwork = all.filter((theme) => theme.clips).flatMap((theme) => [theme.id, theme.room])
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
