# 月光消消乐 · 美术记录

使用 Codex 内置 imagegen 生成游戏插画。美术参考为用户提供的《月亮面包房》局部截图，取牛奶瓶、黄油与面粉袋的质感。游戏只读取项目内的素材。烤盘由 Canvas 计算轮廓，普通食材保持透明底，粉红层表示烤痕，亮框用来标出选择和提示。

棋子图集四列三行，独立切片坐标在 `web/art.js` 的 `clips`。人物图集三列两行，依次为草莓兔、花尾狐狸、雨衣鸭、滑轮鼠、背篓熊、蓝莓冻双胞胎。滑轮鼠也在田字消中出场。烤箱图标预留给后续关卡。

深夜特训图集三列两行。上排是月光糖晶球、爆米花炸弹和披萨滚刀，下排是生面团、曲奇盒和订单用的薄冰图标。棋盘上的麻绳与薄冰按上下左右连通情况绘制，曲奇盒整块覆盖盒内格子。Web Audio 合成音效，未引入外部采样。

第二章的场景从雪夜转到清晨，窄屏取窗户中间的晨光。月印由 `web/art.js` 绘制，紫色月牙、红色果酱、绿色对勾分别表示待铺酱、可复烤和已点亮。

奶油店长是戴月牙饼干厨师帽的奶油色小猫，抱着爱心练习单。使用透明底独立立绘，在选关、出题、练习和讲解时出现。

月光邮局的红色邮筒使用独立的透明立绘。游戏将它画在邮票上，也用作选关入口。卡面沿用动物与夹心包图集，背景随烤盘切换清晨和雪夜。航空信封的双色条纹、月牙、邮戳和留言由 `web/art.js` 在本机绘制。

第三章共用清晨背景。透明图集 `workshop.png` 为两行两列，上排是月亮蛋与空提篮，下排是牛角包与香草奶油。奶油按四邻连通情况绘制不同厚度的边缘，金属轨道和方向箭头由 Canvas 按实际棋盘尺寸绘制。红色倒计时覆盖在食材的右上角，保留食材本来的形状与颜色。

## 最终提示词

### 灯火团圆夜

使用 Codex 内置 imagegen 绘制四张插画，转为 WebP 后随游戏分发。

#### 春节年点

[web/art/spring.webp](web/art/spring.webp)。参考圣诞点心图集的造型和质感，绘制两排六枚透明点心。切片坐标在 `web/themes.js`。

```text
Use case: stylized-concept. Draw a brand new Chinese Spring Festival pastry sprite sheet for our original cozy bakery puzzle game. Supplied image is the old winter set. Replace ALL six subjects with completely new Chinese New Year festival pastries specified below, match the old set's smooth colorful polished 2.5D storybook illustration, volume, tender textures, glossy edible glaze, rich golden-brown fine outline and very readable chunky silhouettes. Landscape 1536 x 1024 transparent PNG. Exactly 3 equal columns by 2 equal rows, each pastry centered in its square, with clear transparent padding on all sides between them. No ground, no drop shadows, no other objects. All six different, full front or slight high view, each should fill 83% of its cell, never touching a neighbor. These are functional little pieces seen at 44px. TOP ROW left to right: (1) bright crimson-red lucky money bag shaped bean paste bun gathered on top with a gold braided cord, one round golden coin with a square hole on front, no text. (2) very cute round white fluffy rabbit milk bun, two short upright pink ears, tiny brown eyes, smiling face, pink blush, tiny red plum flower at one ear. (3) gleaming bright golden yellow Chinese yuanbao sycee-shaped butter pastry, very recognizable broad boat with raised center dome and upswept ends. BOTTOM ROW left to right: (4) deep periwinkle PURPLE five-petal plum blossom taro shortcake seen from slightly above, distinct deep petal indentations, small cluster of gold stamens. (5) vibrant leaf GREEN plump triangular sweet rice dumpling neatly wrapped in overlapping jade bamboo leaves with a single thin golden bow tied around. (6) warm tangerine orange chubby Chinese tiger cub head shaped baked bun with little semicircle ears, cream muzzle, dark chocolate tiger stripes on the forehead, small smile. No text, glyphs, tile frames, cards or white outlines. True transparent alpha background.
```

#### 节日道具

[web/art/spring-gifts.webp](web/art/spring-gifts.webp)。参考本次的春节年点图集，绘制汤圆、青花碗、对灯和玉兔花灯纪念章。

```text
Use case: stylized-concept. Make a second cute puzzle game sprite atlas to accompany this pastry atlas. A NEW square image with exactly FOUR original separate icons arranged as a neat 2x2 square grid, one centered in each equal quadrant, surrounded by an ample transparent margin. Match the dimensional polished Chinese Spring Festival bakery style with soft gloss and fine deep golden outlines. Upper left: one plump brilliant RED Chinese round paper lantern with simple subtle ribs, gold caps and tiny short golden tassel, luminous center with a gold five petal flower, no characters, high readability. Upper right: ONE pearl-white spherical smiling tangyuan Chinese dumpling with pink cheeks, dark sesame eyes, tiny pink flower mark to one side and three tiny black sesame seeds on top, presented alone without bowl, no ears, no body. Lower left: small rounded EMPTY porcelain soup bowl with a rich cobalt blue wave decoration on an ivory ceramic body, gilded lip, view from slightly above. Lower right: one glowing golden rabbit paper lantern for the festival prize, little rabbit in side profile with two long ears, a big red bow at its neck, embossed gold cloud patterns on its flank and tiny red wheels. Each object alone in its own cell, centered, preserve transparent gutters between and around them all. Big simple shapes and cheerful crisp colorful highlights. True alpha transparent background, no boxes, no text, no shadows or floors, no people. Square format 1024 x 1024.
```

#### 灯市地图

[web/art/trail-fair.webp](web/art/trail-fair.webp)。灯市背景单独铺满地图。路线、站点和小动物由游戏绘制。

```text
Use case: illustration-story. Render a stunning original square full-bleed illustrated world map BACKGROUND for a cozy 2.5D Chinese bakery puzzle game. An enchanting Chinese Spring Festival night lantern market seen from high overhead like a miniature diorama. A HUGE empty open courtyard at its heart of softly illuminated deep rich teal-blue glistening flagstones with a faint circular carved plum blossom medallion flush with the ground and a few tiny fallen pink plum petals. No foreground obstructions! Keep the central 65% width and 72% height completely empty, smooth and quiet for overlaying six large game map tokens later. Landscape elements ONLY at the outer edges: Upper left an open traditional Chinese pastry shop with upturned dark teal tiled eaves, glowing amber windows, many plump glowing scarlet lanterns, round bamboo steamer baskets of buns and a little cloud of steam. Upper right a curving ancient arched stone bridge tucked at edge with lanterns and tiny river lights. A flowering pink plum bough curves in from the left edge. Lower left a cute smiling plush Chinese lion dance head in red, ivory and gold, big round eyes. Lower RIGHT corner a prominent luminous golden rabbit-shaped paper lantern sitting with small red festival paper lanterns, mandarin oranges, a few gold coins. Glowing red silk lantern strings along sides. Sumptuous warm luminous golden light against cool indigo and luminous jade night. Cozy magical, whimsical, nuanced glazes and painterly textures, appetizing, polished premium storybook mobile game production art. Balanced appealing composition with strong negative space. No text, NO lettering, NO user interface, NO markers, NO path, no people, no watermark. Square 1:1.
```

#### 年夜烤坊

[web/art/spring-room.webp](web/art/spring-room.webp)。烤坊布景用于春节主题，烤盘轮廓、灯穗和点灯动作由游戏绘制。

```text
Use case: illustration-story. A premium cozy bakery shop interior for an original cute puzzle game, at Chinese Spring Festival in ancient Jiangnan, wide 3:2 landscape full-bleed illustration. Straight-on eye-level view across the smooth warm walnut bakery counter extending across bottom quarter of picture, a pattern of little golden clouds carved in its front. The stage for gameplay is the QUIET, OPEN middle 65% of the entire picture, mostly soft hazy warmly lit deep dark red wooden wall and distant unfocused shelves dimly backlit. Sumptuous decorations focus at extreme left and right edges. Framing the picture are richly lacquered scarlet posts, dark teal and gold carved lattice windows looking out at an indigo evening town lit by spots of warm gold with small exquisite fireworks in the distance. Large luminous ROUND RED ribbed silk lantern with gold tassel at upper left, sprays of pink plum blossoms and smaller matching lanterns upper right, delicate golden knots across topmost edge. Lower left edge of counter: steaming white tangyuan rice balls, one with cute bunny ears, in a small blue-and-white porcelain bowl. Lower RIGHT edge: a plump orange mandarin with green leaves, small stack of beautiful shiny golden sycee ingot shaped pastries and traditional red Chinese gift boxes. Center of table clear and empty. Extremely appealing hand-painted 2.5D storybook mobile game style, round edgelit forms, atmospheric light, beautifully rendered golden pastry textures, polished layered depth and just enough blur in the background. Warm cheerful glow crimson, jade, antique gold, dark plum, teal night sky. No signage, text, letters, glyphs, characters, logos, people, game elements or UI. Full bleed, no border.
```

#### 提灯过小桥

用 Sound 生成原创器乐，剪辑并交叉淡化循环接点，导出约 54 秒的 [web/music/spring.mp3](web/music/spring.mp3)。

```text
Compose a completely original instrumental background loop for a cozy Chinese Spring Festival bakery puzzle game. Evening walk among glowing silk lanterns with a basket of warm buns. Lively but tender and unhurried, smiling, dancing rhythm, 4/4 around 106 BPM. A clear, sprightly pipa plays a new lilting pentatonic motif over gently rocking pizzicato strings, a warm guzheng answers it with little falling ornaments. A soft breathy dizi takes a contrasting bridge in its middle register. Round plucked bass, a discreet hand drum pulse, a few muted woodblock taps sparkle on the offbeats. Small acoustic chamber ensemble, warm stereo near-field sound. Leave space between phrases for game sounds. No voice, no crowds, no fireworks, no samples of existing tunes, no loud cymbals. Return to the opening texture in the last eight bars. Finish a bar on a light pickup that leads right into the first downbeat for continuous looping. Steady dynamics, no fade to silence.
```

### 星铃雪夜

以 `web/art/trail-snow.webp` 为风格参考，使用 Codex 内置 imagegen 生成不透明的方形冰湖背景，转换为 [web/art/trail-yule.webp](web/art/trail-yule.webp)。站点、路线和旅行中的小动物由游戏单独绘制。手账的纪念章取自湖岸右下角的雪橇。圣诞树顶星、雪人的积雪树枝和袜口挂环由 `web/art.js` 按烤盘形状绘制。

```text
Use case: illustration-story. A completely new square, full-bleed hand-painted 2.5D Christmas Eve level map background for an original cozy bakery puzzle game. The reference is our existing snow village map for art style, soft miniature scale, isometric overhead view and generous negative space only. New setting: a moonlit Christmas cookie market around a broad open skating pond of frosty luminous turquoise blue ice. Beautiful soft textured sparkling ice surface with hints of sweeping skate curves, snowflakes, tiny star reflections. Absolutely keep the CENTER 64% OF WIDTH AND 70% OF HEIGHT open, empty and quiet with no obstacles. NO PATHS, NO UI, NO NODES, NO TEXT, NO NUMBERS. Map markers will be added later. At the upper RIGHT corner a glorious lit Christmas tree with a big glowing gold star and many colorful baubles, striped candy canes, garland and gift packages. Upper LEFT: a warmly lit gingerbread chalet bakery with snow capped red tiled roof, decorated stockings, green wreath, glowing windows and a wooden sign shaped like golden bread, no lettering. Lower left corner: a cheerful white snowman wearing a knitted red scarf with a small lantern, next to a snow-laden fir branch. Lower right corner: a red sleigh piled with gifts and bread baskets. Narrow snowy banks and little frosted pines and tiny warm golden fairy lights just at outer edges. Compose decorative groups tightly in four corners to leave the ice rink clear. Deep teal and cool sapphire night shadows with bright gold glows, fresh crimson and evergreen accents. Cozy magical soft light, dimensional painterly brushwork, appetizing details, playful and sweet, polished original artwork. Full bleed, no frame, no horizon, no logos.
```

### 圣诞烤坊

用 Codex 内置 imagegen 生成两张新图，保留透明通道并转成 WebP 随游戏打包。原味图集保持原样。四套棋盘底色沿用关卡的色号。糖果包边、绿松枝和小灯在 Canvas 上沿实际轮廓绘制。每类目标各占相同的一段进度，按已完成比例相加，从正上方顺时针点亮灯串。灯光完全由当前订单推算，过关后不会重置别的进度。

#### web/art/christmas.webp

以 `web/art/pantry.png` 为质感参考，透明背景开关为 `true`。六枚棋子的切片坐标在 `web/themes.js`。

```text
Use case: stylized-concept. Asset type: a single 3-column by 2-row transparent sprite atlas of six NEW original Christmas bakery match-3 pieces. The provided pantry image is our game's style reference ONLY. Match its plump 2.5D hand-painted polished edible material, crisp warm fine dark caramel contour, luminous upper left highlights, depth and saturation. New subjects. The entire output image is landscape 3:2, EXACTLY six separate chunky icons, each centered and equally scaled inside its own square cell with generous transparent gutters, all fully inside image, clear at 42 px.
Top left: one thick, hooked vivid ruby red and white diagonally striped strawberry candy cane, tilted at 35 degrees so the silhouette fills the square, with a shiny little red ribbon at its neck, mostly scarlet.
Top center: one adorable round WHITE milk marshmallow snowman, plump round body and big round head with two chocolate eyes, happy smile and tiny orange carrot nose, small sky blue knitted hat and scarf, white is dominant.
Top right: a single buttery YELLOW GOLD bell-shaped shortbread cookie like a Christmas bell with a raised clapper and little loop, gleaming golden-yellow butter glaze, with one tiny piped icing star, dominant color yellow.
Bottom left: one spherical dark BLUEBERRY BLUE / VIOLET glossy Christmas bauble bonbon with a single bold pale blue snowflake icing symbol on front and a small gold cap on top.
Bottom center: one triangular deep GREEN tiered Christmas tree made of piped bright mint-green buttercream with tiny red sugar pearls and a small gold star on top, tiny biscuit base. Broad lush tiers.
Bottom right: one adorable smiling round toasted BROWN reindeer gingerbread face cookie with two stubby chocolate antlers and ears, cream muzzle, red candy nose, two chocolate dot eyes.
Exactly these six. Bold, SIMPLE clearly different silhouettes. NO plates, no background, no checkerboard, no white sticker borders, no ground shadows, no tiles or dividing lines, no letters, no extra elements. Genuine transparent alpha background.
```

#### web/art/christmas-room.webp

透明背景开关为 `false`。竖屏侧重左边的雪窗，明信片侧重右边的圣诞树。

```text
Use case: illustration-story. A finished original ultra wide 16:9 landscape full bleed background painting for a cozy moonlit Christmas bakery puzzle game. BACKGROUND ONLY, no board, no user interface, no graphic overlay, no writing or watermark. Rich lovingly hand painted 2.5D animated storybook style with soft painterly textures, slightly chunky rounded forms, magical warm golden light, clear silhouettes, lovely saturated cranberry red, fir green, golden dough and wintry deep blue. Eye level in a timber bakery looking across an empty worn honey wood counter in bottom quarter. Framing composition is essential. In the far LEFT 16 percent an arched window looking out to a blue snowy village at night, glowing crescent moon above snow roofs, with a small lantern, red Christmas stocking and a steaming cup of cocoa with red-and-white candy cane on the counter in lower left corner. In the far RIGHT 17 percent a lush Christmas tree with warm glowing fairy lights, shiny red & gold glass ornaments, a few gingerbread man cookies hung as ornaments, tasteful small presents in red ribbons and a plate of golden Christmas bread at lower right corner. Along the very top edge an evergreen garland with a few red bows and softly glowing tiny golden lights strung in arcs. Absolutely keep broad middle 65 percent softly defocused, quiet and darker with deep warm-toned wooden bakery shelves fading into shadow, a hint of fireplace glow, uncluttered for game pieces to be overlaid later. Keep all detail concentrated in far side edges, very top edge and bottom corners. Gentle warm light bouncing around, inviting depth. No characters, no letters, no border, no snow indoors.
```

### web/art/workshop.png

透明背景开关为 `true`。

```text
Draw a single square, transparent-background 2 by 2 GAME SPRITE ATLAS for an original cozy moonlit bakery match-three game. The entire image has exactly four isolated, separate objects, one centered in each equal square quadrant, evenly sized, perfectly centered at (25%,25%), (75%,25%), (25%,75%), (75%,75%). Leave clear transparent margins 12% inside each quadrant so every icon is fully separate, never crossing a midline. No tiles, no backing, no ground, no drop shadow, no divider lines, no frames, no writing, no numbers, no watermark.
Top left: ONE unbroken plump upright pale ivory hen's egg with subtle warm caramel speckles at its bottom, luminous white gloss and a tiny gold crescent moon pattern, clean recognizable smooth eggshell. No nest.
Top right: an EMPTY short broad oval honey golden woven wicker egg basket viewed from slightly above, inviting open top, short curved woven handle behind, a little red gingham cloth tucked over the lip. NO eggs.
Bottom left: ONE conspicuously crescent-shaped, curved freshly baked golden-orange croissant with distinct flaky folded layers, buttery highlights and rich toasted russet ends, outer tips curled upward, no plate, no numbers.
Bottom right: a single luscious, sculpted piped rosette dollop of thick vanilla whipped cream with a curled tip, luxurious glossy ivory ridges and soft honey cream shadows, no plate, no garnish.
All four large, chunky silhouettes, rendered with a polished cute painterly 2.5D style like a high-end bakery game. Warm dark caramel contours with precise edge detail, creamy warm colors with bright highlights from top left and soft ambient occlusion. Clear, cheerful and delicious. Readable at tiny icon size. All 4 sprites isolated on true transparent alpha.
```

### web/art/mailbox.png

透明背景开关为 `true`。

```text
Use case: stylized-concept. Create an original decorative transparent sprite for the Moon Post Office in a cozy premium Chinese bakery match-3 game. One single chunky, adorable miniature tabletop LETTER BOX with a very rounded domed strawberry-coral red enamel roof, cherry red body with a golden trim, broad dark letter slot near the top, a single pale buttercream envelope with a red heart wax seal halfway out of the slot at a playful angle. A prominent butter-yellow crescent moon and one little star on its front lower panel; a short wide flared polished toffee-brown base attached directly to the body. Small raised gold flag on one side. Rich volume with subtle specular highlights, delicate warm brown contour, lovingly hand painted, dimensional 2.5D chibi casual game inventory icon with a polished candy surface. Warm light from top left. View 3/4 front, nearly head on, slight top visible. Compact square silhouette centered in a 1:1 canvas, fills around 87 percent width and height, keep 5 percent transparent safe space at edges. Legible at 55 pixels. No lettering, numbers or text, no watermark, no extra characters, no white stroke, no detached decoration, no scene, no sticker border, no floor or cast shadow. Transparent background.
```

### web/art/cream.png

透明背景开关为 `true`。

```text
Use case: stylized-concept. For an original cozy Chinese match-three bakery game, one single 1:1 transparent PNG character icon of the friendly pastry chef "Cream", an adorable round ivory white chibi kitten baker holding up a small kraft order pad with a single raspberry-red heart on it in one paw, and gripping a short golden pencil in the other paw. Full head and upper bust, peeking forward towards viewer, both small paws visible. Big cream-colored fluffy chef toque decorated with one tiny yellow crescent biscuit off center, small pointy ears with pink inside, enormous glossy cocoa brown round eyes with warm reflections, a little open smiling mouth, rosy round cheeks, two delicate whiskers, a saturated blueberry violet kerchief and turquoise apron. Beautifully lit dimensional 2.5D kawaii toy-like portrait. Rich warm velvety fur with subtle fine painted texture and golden highlights on upper left, dark thin cocoa contours. Very premium detailed hand painted storybook mobile game quality, inviting and magical. A single simple chunky cute silhouette legible at 80px; fit the whole head, hat and paws in frame occupying 90 percent of the square with clear air all around. Pure transparent background including between ears. No sticker border, white outline, text, lettering, numerals, watermark, UI, backdrop, sparkles, table, floor, basket, other decoration or cast shadow.
```

### web/art/dawn.png

透明背景开关为 `false`。

```text
Use case: stylized-concept. Single edge-to-edge wide horizontal 16:9 environmental background painting for the morning chapter of an original cozy Chinese casual mobile game called Moon Bakery. No game board, no UI. The viewpoint is from just behind the counter of a very cozy Alpine woodland bakery at peach sunrise after a snowy night. A soft honey-colored wood worktop with a few flour flecks spans the BOTTOM QUARTER of the image, clear and unoccupied in its middle, a small blue gingham napkin at lower left, at far lower right a small plate with two crescent rolls. Upper left: beautiful old arched timber window looking out on powder snow capped blue roofs, peach dawn sky and a sliver of silver crescent moon. Soft warm golden sun shafts. Upper right: rounded dark wooden wall shelves with little cobalt and ivory ceramics, two blueberry jam jars, a copper teapot, some hanging herbs and a basket of breads, warm highlights. Along the very top: delicate foliage and a few gold star-shaped pendant ornaments. In the top center a second timber arch and enough morning sky visible that the narrow central third is beautiful when cropped for portrait phone. Main middle half in soft focus and medium-value quiet warm apricot wood tones so a game board may be overlaid later. Charming hand-painted premium storybook background, soft chunky hand-illustrated shapes, creamy light, warm golden caramel, luminous blue and coral, charming 2.5D chibi kitchen atmosphere, magical and inviting, lovely atmospheric depth. Keep all counter lines horizontal, natural perspective, fill the entire image. No people, animals, faces, silhouettes, words, signage, text, writing, letters, panels, floating icons, interface, border or watermark.
```

### web/art/midnight.png

透明背景开关为 `true`。

```text
Use case: stylized-concept. Asset: a single 1536 by 1024 wide transparent game sprite atlas for an original cozy Moon Bakery match-three mobile game. Exactly SIX separated full-size premium glossy illustrated toy-like objects in a strict evenly spaced 3-column, 2-row grid of equal square 512x512 cells. Invisible grid! Transparent PNG, true empty alpha everywhere between and around objects. No background, floor, drop shadows, no lettering, digits, badges, frame, borders, or white outline. One bold clear chunky silhouette per cell with 11 percent empty margin all four sides inside each equal cell. No part touching. Inviting polished 2.5D hand-painted cute chibi Chinese casual game item art, gentle thin dark caramel edge, vibrant jewel colors and creamy highlights from upper left, rounded dimensional forms, very legible at 45 pixels.
Top row left to right:
1. A perfect round full moon crystal candy orb, deep cornflower blue and lavender iridescent faceted sugar glass with glowing silver white crescent moon and two little golden star sprinkles trapped inside. No stand.
2. A plump round red and cream striped popcorn bomb cup overflowing with fluffy buttery popcorn, short curved chocolate wick and a tiny golden spark.
3. A single big round polished silver PIZZA CUTTER wheel with center brass axle and short chunky glossy tomato-red handle pointing diagonally up right.
Bottom row left to right:
4. A single cute raw bread dough creature, soft light warm peach and honey beige puffy blobby sourdough with one little bubble on its head, sleepy dark round eyes, tiny curved smile, rosy cheeks, two side folds. No plate.
5. An opaque closed square strawberry-red metal cookie gift tin, front-on mostly top-down, rounded corners, gold rim, beautiful teal ribbon and bow with a single large chocolate chip cookie medallion in center of lid. No perspective tilt.
6. A shiny large chunky clear cyan blue ice cube, faceted angular glossy edges with white glints, simple white six-point snowflake in the center.
```

### web/art/pantry.png

透明背景开关为 `true`。

```text
Use case: stylized-concept. A production transparent sprite sheet of twelve separate icons for an original Chinese casual match-3 bakery game. The tiny attached sample is a style reference for the dimensional milk bottle, butter and cloth flour sack ONLY. Draw a brand new clean, high-resolution set. Landscape 4:3 PNG. Strict FOUR COLUMNS and THREE ROWS regular equal invisible square cells. Center EACH single object in its cell at the same visual size filling 79 percent of its cell, with generous transparent gutters. No props outside any cell. Chunky, plump, round, adorable chibi forms. Finely painted 2.5D game assets lit softly from upper left, tactile dimensional volume with creamy highlights and saturated candy colours, thin rich chocolate coloured contours, small material details, readable at 44px, slight 3/4 front view. No faces. No white contour. No floor, no cast shadow, no tile backing, no discs, rectangular background, text, frames, numbers, glows, grid lines, or labels.
Top row left to right: (1) large juicy bright strawberry-red single strawberry, shiny yellow seeds, leafy green cap. (2) squat pear-shaped clear GLASS MILK BOTTLE full of creamy white milk with a large fluted blue cloth cap tied with a blue bow and sky-blue bottom rim, no plate. (3) plump golden-yellow five-point STAR shaped butter biscuit with softly toasted edges, shiny buttery center. (4) two large ripe indigo purple blueberries with lighter violet shine and one little leaf, a single compact cluster.
Middle row left to right: (1) a chunky vivid mint-green round macaron with pale cream filling, on its side, little mint leaf. (2) plump tan cloth FLOUR SACK open showing flour, one little wooden scoop in it, wide orange band and golden wheat emblem, like sample. (3) horizontal round bakery rolling pin with warm wooden center and bright red end handles. (4) spherical warm golden choux cream puff pastry with thick pink cream and a single red cherry on top.
Bottom row left to right: (1) chunky magical crescent croissant studded with bright rainbow sugar gems, golden. (2) adorable round bubble glass jar full of ruby red strawberry jam with red-white gingham cloth lid and twine. (3) golden-brown round sandwich bun with white cream and a thick layer of red strawberry jam in the middle, cut open to see filling, little powdered sugar heart on top. (4) a polished copper and red toy oven with a glowing fire in its mouth, cute chimney. Separate each fully freestanding silhouette with clear transparent space.
```

### web/art/night.png

透明背景开关为 `false`。

```text
Use case: illustration-story. Original, breathtakingly cozy full bleed illustrated background for a premium casual bakery puzzle game. Wide landscape 16:9, panoramic nighttime interior of a tiny woodland cottage bakery, viewed from behind a smooth wide wooden worktop. Dreamy indigo blue exterior contrasted with delicious honey-orange glow, soft rich shadows. Whimsical Chinese chibi game environment with rounded dimensional shapes, finely polished soft painterly 2.5D textures, beautiful wood grain and tiny highlights. Upper left is a tall ARCHED wooden window, through the glass a big butter-yellow crescent moon in a midnight cobalt sky with little stars and snowflakes, snowy evergreen trees and a few warmly lit cottages in blue snow. Top crossbeam with delicate glowing star-shaped fairy lights, little lanterns. At far RIGHT an inviting round cream-and-red brick bread oven with soft fire glowing, shelves of baked goods and breads next to copper pans. Lower 22 percent a honey wooden countertop receding toward the back. On the two extreme bottom corners ONLY strawberry jam, wooden spoon, a basket with fresh bread, flour bag, folds of deep rose gingham napkin. The middle 57 percent calm, LOW DETAIL, gently shaded teal and brown cabinetry in soft focus, a space where a puzzle board will be overlaid later. Detailed around edges, balanced, comfortable warm glow, magical. NO characters, NO letters, no signage, no text, no UI, no border, no board, no icons, no watermark.
```

### web/art/friends.png

透明背景开关为 `true`。

```text
Use case: stylized-concept. Transparent PNG sprite sheet of original, exquisitely cute animal customers for a high-end cozy bakery game. Landscape 3:2 image, exactly THREE columns TWO rows regular invisible square cells with TRANSPARENT gutters. Exactly SIX independent character portraits, evenly spaced and same size, centered in individual cells at x=16.7%,50%,83.3%, y=25%,75%. An adorable plump chibi animal each, warm smiles, rosy cheeks, sparkling dark cocoa eyes, soft fluffy fur, rich dimensionality, glossy bright vivid highlights, subtle chocolate brown outline. A beautiful painterly 2.5D Chinese mobile game aesthetic, very readable. All facing front, bust view, both little front paws visible below chin as if peeking over an invisible ledge. Full ears and paws inside cell with 10 percent empty margin every side. No body below paws. No actual ledge. No environment, no panels, no background, no floor or cast shadows, no white outline, no text, no frames, no floating decorations. Clear alpha space between each animal.
Top row from left to right: (1) fluffy little white bunny with pink ear centers and red strawberry bow on ear, wearing an ivory baker hat tilted to one side, little red neckerchief. (2) mischievous orange-red fox with cream cheeks, purple scarf and tiny golden crown. (3) adorable yellow duckling with orange bill, baby-blue rain hat and blue raincoat.
Bottom row from left to right: (1) little blue gray field mouse with two huge round peach pink ears, wearing yellow cap and golden neckerchief. (2) milk chocolate brown bear cub with tan muzzle and green backpack straps. (3) Two little round bright blueberry-blue jelly baby creatures snuggled together as one portrait, each has tiny paws, glossy eyes, a small purple blueberry with leaf on their head. Each portrait fits entirely in its cell, isolated on true transparency.
```

### web/art/logo.png

透明背景开关为 `true`。

```text
Use case: logo-brand. Create an original professional Chinese title LOGOTYPE for a premium cute woodland bakery puzzle game. Very wide horizontal canvas 3:1, true transparent background. Render ONLY these exact FIVE Chinese characters, very legible, big and bold in ONE horizontal line left to right: "月光消消乐". Both 消 characters must be present. A dimensional hand-lettered title with fat plump rounded letters made of softly baked golden honey brioche with ivory cream highlights and a chocolate-brown bevel edge. Very clear frontal Chinese strokes. Tiny single red strawberry with green leaf tucked at the top between the last two characters, a little golden crescent croissant motif and two tiny star-shaped cookies over the first two characters. Warm honey gold and ivory, rich dark cocoa border. Silhouetted 2.5D painterly cartoon game logo with glossy delicious texture. Centered horizontally, fill the width, only a little transparent margin. NO panel, banner, sign, frame, no white trim, no subtitle or extra text, no backdrop or scene, no mascot, no Roman letters.
```

### 旅程地图

三张独立场景由内置 imagegen 生成。采用俯视的手绘立体烘焙小镇，四角布景、中央留白，原画中没有路线、站点或文字。1254×1254 原尺寸用本机 FFmpeg 的 libwebp 编码，质量 89，压缩级别 6。网页只读取当前地图，离线版在构建时内嵌三张图。

| 文件 | 画面 |
| --- | --- |
| `web/art/trail-snow.webp` | 初雪草莓村，蓝紫雪地、浆果灯串、果酱小车和亮灯的姜饼屋 |
| `web/art/trail-morning.webp` | 蓝莓晨园，清晨光束、蓝莓双子屋、矮风车、蜂蜜松饼与小溪 |
| `web/art/trail-oven.webp` | 云上烘焙坊，饼干地面、铜制圆顶烤炉、云朵蒸汽和传送带 |

`web/journey.js` 按百分比坐标排列站点。SVG 绘制主路与支线，动物、订单、印章复用原棋子图集。站点和实走教学都使用可交互控件，支持减少动态效果。

### assets/icon-original.png

透明背景开关为 `false`。保留 1254×1254 的高清原图。0.5.1 起，桌面、网页和单文件版使用 256×256 的索引色 PNG，文件大小从 2,747,989 字节减到 46,463 字节。图标地址的 `v` 参数取小图 SHA-256 的前八位，保证替换图标后会使用新地址。

仅在更换原图时需要重新导出。使用本机 BuckyOS 已有的 FFmpeg，从项目根目录运行以下命令。完成后将输出摘要的前八位同步到 `dapp_meta/app.json` 的 `presentation.links.app_icon_url` 和 `web/index.html` 的图标链接。打包时会检查这两处。

```bash
"${BUCKYOS_ROOT:-/opt/buckyos}/tools/bin/ffmpeg" -i assets/icon-original.png \
  -vf 'scale=256:256:flags=lanczos,split[a][b];[a]palettegen=max_colors=256:reserve_transparent=0[pal];[b][pal]paletteuse=dither=sierra2_4a' \
  -frames:v 1 -compression_level 9 web/icon.png
sha256sum web/icon.png
```

原图提示词如下。

```text
Use case: logo-brand. Square full bleed small mobile game app icon, no rounded mask. A single adorable chubby white bunny bakery chef with huge dark eyes, little pink cheeks, a chef hat between two pink ears, a tiny strawberry bow and red neckerchief, holding one very large golden star-shaped buttery cookie with a strawberry. All elements close up, iconic silhouette fills center 90% of canvas. Cute layered 2.5D illustrated casual game art, rich texture, cocoa outlines, buttery highlights. Deep midnight sapphire sky with a glowing crescent moon and a few stars behind bunny. Warm soft light, sharp focal point, highly legible at 60px, NO text, no numbers, no logos, no frame.
```
