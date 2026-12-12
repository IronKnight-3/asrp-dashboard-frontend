"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Plus, Pencil, Trash2, ChevronUp, ChevronDown, X, Save, Eye, RefreshCw, Smile, Sparkles, AtSign } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

// Shared handbook section used by Management, High Ranks, Staff,
// Discord Staff and Administration. Administration members create/edit/delete docs
// (ordered sections with heading + body, Discord-style markdown and
// server emojis); everyone with access to the host page can read.
// Reading view: handbook tabs on top, section sub-tabs below.
// The API enforces both gates and returns canEdit.
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const BTN = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
const fmtD = (d) => (d ? new Date(d).toLocaleString() : "—");
// Built-in standard emojis for the picker (inserted as raw unicode).
// Server custom emojis come from /api/emojis; these cover the common
// Discord/unicode set so the picker is not limited to server uploads.
const STANDARD_EMOJI_TEXT = [
  "😀 grinning smile|😁 beaming smile|😂 joy laughing tears|🤣 rolling laughing rofl|😊 smiling blush happy|😇 innocent halo|🙂 slightly smiling|🙃 upside down|😉 wink|😌 relieved|😍 heart eyes love|🥰 smiling hearts|😘 face blowing kiss|😗 kissing|😙 kissing smiling|😚 kissing closed eyes|😋 yum tongue|😛 tongue out|😜 wink tongue|🤪 zany silly|😝 squinting tongue|🤑 money mouth rich|🤗 hugging|🤭 hand over mouth giggle|🤫 shushing quiet|🤔 thinking|🤨 raised eyebrow|😐 neutral|😑 expressionless|😶 no mouth speechless|🙄 eye roll|😏 smirk|😣 persevering|😥 sad relieved|😮 open mouth wow|😯 hushed|😲 astonished|😳 flushed|🥺 pleading puppy eyes|😦 frowning open mouth|😧 anguished|😨 fearful scared|😰 anxious sweat|😢 crying sad|😭 loudly crying|😱 scream terror|😖 confounded|😞 disappointed|😓 downcast sweat|😩 weary tired|😫 tired|🥱 yawning sleepy|😴 sleeping zzz|😪 sleepy|😵 dizzy knocked out|🤐 zipper mouth secret|🥴 woozy drunk|🤢 nauseated sick|🤮 vomiting|🤧 sneezing|😷 mask sick|🤒 thermometer fever|🤕 bandage hurt|🤯 exploding head mind blown|🥳 partying celebration|😎 sunglasses cool|🤠 cowboy hat|😈 smiling devil|👿 angry devil|💀 skull dead|☠️ skull crossbones|👻 ghost|👽 alien|👾 alien monster|🤖 robot|🎃 jack-o lantern pumpkin|😺 grinning cat|😸 smiling cat joy|😹 cat tears joy|😻 heart eyes cat love|😼 cat smirk|😽 kissing cat|🙀 weary cat scream|😿 crying cat|😾 pouting cat",
  "👋 waving hand hello|🤚 raised back hand|🖐️ hand fingers splayed|✋ raised hand|🖖 vulkan salute|👌 ok hand|🤌 pinched fingers|🤏 pinching hand small|✌️ victory peace|🤞 crossed fingers luck|🫰 hand heart money|🤟 love you gesture|🤘 sign of horns rock|🤙 call me hand|👈 pointing left|👉 pointing right|👆 pointing up|👇 pointing down|☝️ pointing up one finger|👍 thumbs up plus one|👎 thumbs down minus|✊ raised fist|👊 oncoming fist punch|🫡 saluting face|🤛 left facing fist|🤜 right facing fist|👏 clapping hands applause|🙌 raising hands praise|👐 open hands|🤲 palms up together|🤝 handshake deal|🙏 folded hands pray please thanks|✍️ writing hand|💪 flexed biceps strong|🦾 mechanical arm|🦿 mechanical leg|🦵 leg|🦶 foot|👂 ear|🦻 ear hearing aid|👃 nose|🧠 brain|🫀 anatomical heart|🫁 lungs|🦷 tooth|🦴 bone|👀 eyes looking|👁️ eye|👅 tongue|👄 mouth lips|👶 baby|🧒 child kid|👦 boy|👧 girl|🧑 person adult|👱 blond person|👨 man|🧔 bearded person|👨‍🦰 red hair man|👨‍🦱 curly hair man|👨‍🦳 white hair man|👨‍🦲 bald man|👩 woman|👩‍🦰 red hair woman|👩‍🦱 curly hair woman|👩‍🦳 white hair woman|👩‍🦲 bald woman|🧓 older person|👴 old man|👵 old woman|🙍 frowning person|🙎 pouting person|🙅 gesturing no|🙆 gesturing ok|💁 tipping hand|🙋 raising hand|🧏 deaf person|🙇 bowing person|🤦 facepalm|🤷 shrug|🧖 sauna person steam|💆 massage person|💇 haircut person|🚶 walking person|🧍 standing person|🧎 kneeling person|🏃 running person runner|💃 dancing woman|🕺 dancing man|🕴️ man in suit levitating|👯 people partying|🧖 person sauna|🛀 bath person|🛌 sleeping person bed",
  "👮 police officer cop|👨‍🚒 firefighter|👩‍🚒 firefighter woman|🧑‍🚒 firefighter person|👨‍⚕️ health worker doctor|👩‍⚕️ health worker woman|🧑‍⚕️ health worker person|👨‍🏫 teacher man|👩‍🏫 teacher woman|🧑‍🏫 teacher person|👨‍🎓 student graduate man|👩‍🎓 student graduate woman|🧑‍🎓 student graduate person|👨‍💼 office worker man|👩‍💼 office worker woman|🧑‍💼 office worker person|👨‍🔧 mechanic man|👩‍🔧 mechanic woman|🧑‍🔧 mechanic person|👨‍🍳 cook chef man|👩‍🍳 cook chef woman|🧑‍🍳 cook chef person|👨‍⚖️ judge man|👩‍⚖️ judge woman|🧑‍⚖️ judge person|👨‍🌾 farmer man|👩‍🌾 farmer woman|🧑‍🌾 farmer person|👨‍🏭 factory worker man|👩‍🏭 factory worker woman|🧑‍🏭 factory worker person|👨‍💻 technologist man|👩‍💻 technologist woman|🧑‍💻 technologist person|👨‍🎤 singer man|👩‍🎤 singer woman|🧑‍🎤 singer person|👨‍🎨 artist man|👩‍🎤 artist woman|🧑‍🎨 artist person|👨‍✈️ pilot man|👩‍✈️ pilot woman|🧑‍✈️ pilot person|👨‍🚀 astronaut man|👩‍🚀 astronaut woman|🧑‍🚀 astronaut person|🕵️ detective spy|👨‍🦱 curly hair|🦸 superhero|🦹 supervillain|🧙 mage wizard|🧚 fairy|🧛 vampire|🧜 merperson mermaid|🧝 elf|🧞 genie|🧟 zombie|💂 guard|🥷 ninja",
  "❤️ red heart love|🧡 orange heart|💛 yellow heart|💚 green heart|💙 blue heart|💜 purple heart|🖤 black heart|🤍 white heart|🤎 brown heart|💔 broken heart|❣️ heart exclamation|💕 two hearts|💞 revolving hearts|💓 beating heart|💗 growing heart|💖 sparkling heart|💘 heart arrow cupid|💝 heart ribbon gift|💟 heart decoration|♥️ heart suit|✅ check mark button approved yes|❌ cross mark no|❎ cross mark button|✔️ check mark yes|✖️ multiplication x|➕ plus|➖ minus|➗ divide|✳️ eight spoked asterisk|❗ exclamation mark|❓ question mark|ℹ️ information|⚠️ warning alert|🚫 prohibited no entry|⛔ no|🔴 red circle|🟠 orange circle|🟡 yellow circle|🟢 green circle|🔵 blue circle|🟣 purple circle|🟤 brown circle|⚫ black circle|⚪ white circle|🟥 red square|🟧 orange square|🟨 yellow square|🟩 green square|🟦 blue square|🟪 purple square|🟫 brown square|⬛ black large square|⬜ white large square|▪️ black small square|▫️ white small square|◼️ black medium square|◻️ white medium square|🔶 orange diamond large|🔷 blue diamond large|🔸 small orange diamond|🔹 small blue diamond|🔺 red triangle up|🔻 red triangle down|⬆️ up arrow|⬇️ down arrow|⬅️ left arrow|➡️ right arrow|↗️ up-right arrow|↘️ down-right arrow|↙️ down-left arrow|↖️ up-left arrow|🔄 counterclockwise arrows|🔁 repeat|🔂 repeat single|⏩ fast forward|⏪ fast reverse|⏫ fast up|⏬ fast down|⏭️ next track|⏮️ previous track|⏯️ play pause|⏸️ pause|⏹️ stop|⏺️ record|⏏️ eject|🎵 musical note|🎶 musical notes|🔔 bell notification|🔕 bell with slash muted|📣 megaphone loudspeaker|📢 public address loudspeaker",
  "📌 pushpin pin|📎 paperclip attachment|🖇️ linked paperclips|✂️ scissors cut|📍 round pushpin location|🔍 magnifying glass search|🔎 magnifying glass tilted right|🔒 locked lock security|🔓 unlocked open|🔐 locked with key|🔑 key|🗝️ old key|🔨 hammer|🪓 axe|⛏️ pickaxe mining|🛠️ hammer wrench tools settings|⚙️ gear settings|🧰 toolbox|🧯 fire extinguisher|💣 bomb|🔫 pistol gun water|🧨 firecracker dynamite|🗡️ dagger knife|⚔️ crossed swords|🛡️ shield protection|🚪 door|🛗 elevator|🖥️ desktop computer monitor|⌨️ keyboard|🖱️ computer mouse|💾 floppy disk save|💿 optical disk cd|📀 dvd disk|📷 camera|📸 camera flash|🎥 movie camera video|📺 television tv|📻 radio|🎙️ studio microphone|🎚️ level slider control|🎛️ control knobs|⏰ alarm clock|⏱️ stopwatch timer|⏲️ timer clock|⏳ hourglass not done|⌛ hourglass done|⌚ watch|📱 mobile phone|📲 phone with arrow|☎️ telephone|📞 telephone receiver|📟 pager|📠 fax|🔋 battery|🪫 low battery|🔌 electric plug|💡 light bulb idea|🔦 flashlight|🏮 red paper lantern|🪔 diya lamp|📚 books|📖 open book|📔 notebook decorated cover|📕 closed book red|📗 closed book green|📘 closed book blue|📙 closed book orange|📓 notebook|📒 ledger|📃 page curl document|📜 scroll|📄 page document|📑 bookmark tabs|🔖 bookmark|🏷️ label tag|💰 money bag wealth|💴 yen banknote|💵 dollar banknote|💶 euro banknote|💷 pound banknote|💸 money wings flying|💳 credit card payment|🧾 receipt invoice|💲 heavy dollar sign money",
  "📋 clipboard checklist|📅 calendar date|📆 tear-off calendar|🗓️ spiral calendar|📇 card index divider|🗃️ card file box|🗳️ ballot box vote|🗄️ file cabinet|📁 file folder|📂 open file folder|📥 inbox tray|📤 outbox tray|📦 package box|📫 mailbox closed mail|📪 mailbox closed mail lowered|📬 mailbox open mail|📭 mailbox open mail lowered|📮 postbox|✉️ envelope mail|📧 email e-mail|💌 love letter|📨 incoming envelope|📩 envelope with arrow|🔏 locked envelope|📝 memo note writing|✏️ pencil|✒️ black nib pen|🖊️ pen writing|🖌️ paintbrush|🖍️ crayon|🖋️ fountain pen|📐 triangular ruler|📏 straight ruler|🧮 abacus calculator|🏆 trophy winner|🥇 gold medal first|🥈 silver medal second|🥉 bronze medal third|🎖️ military medal award|🏅 sports medal|🎗️ reminder ribbon award|🎫 ticket admission|🎟️ admission ticket|🤿 diving mask snorkel|🎭 performing arts theater masks|🎨 artist palette painting|🎬 clapper board movie|🎤 microphone singing|🎧 headphones audio|🎼 musical score|🎹 piano keyboard music|🥁 drum|🪘 long drum|🎺 trumpet horn|🪿 goose bird|🪩 mirror ball disco|🧸 teddy bear toy|♟️ pawn chess|♣️ club suit cards|♥️ heart suit cards|♦️ diamond suit cards|🃏 joker card wild|🎲 dice game random|🔮 crystal ball|🧿 evil eye nazar|🪬 hamsa amulet|🎯 bullseye target dart|🪀 yo yo toy|🪁 kite|🔫 water pistol toy|🎱 pool 8 ball|🎮 video game controller|🕹️ joystick arcade|🧩 puzzle piece|♠️ spade suit cards",
  "🚓 police car|🚔 oncoming police car|🚒 fire truck fire engine|🚑 ambulance|🚐 minibus van|🚚 delivery truck|🚛 articulated lorry truck|🚜 tractor|🏎️ racing car|🚗 automobile car|🚘 oncoming automobile|🚖 taxi oncoming|🚕 taxi cab|🚙 sport utility vehicle suv|🚌 bus|🚎 trolleybus|🚍 oncoming bus|🚑 ambulance vehicle|🚨 police car light siren|🚧 construction barricade|🚦 vertical traffic light|🚥 horizontal traffic light|🚲 bicycle bike|🛴 kick scooter|🏍️ motorcycle motorbike|🛵 motor scooter|🚂 locomotive train|🚆 train metro|🚇 subway metro|🚈 light rail train|🚝 monorail|🚞 mountain railway train|🚋 tram car|🚊 trolleybus tram|✈️ airplane plane flight|🛫 airplane departure takeoff|🛬 airplane arrival landing|🛩️ small airplane|🚀 rocket launch|🛸 flying saucer ufo|⛽ fuel pump gas station|🗺️ world map|🧭 compass navigation|🏔️ snow capped mountain|🌋 volcano|🏕️ camping tent|🏖️ beach umbrella sand|🏝️ desert island|🏜️ desert|🏰 castle|🏯 japanese castle|🏟️ stadium|🏙️ city buildings skyline|🌆 city sunset|🌃 night with stars city|🌉 bridge night lights|🌁 foggy bridge|🌍 globe europe africa earth world|🌎 globe americas earth|🌏 globe asia australia earth",
  "🍎 red apple fruit|🍐 pear fruit|🍊 tangerine orange fruit|🍋 lemon fruit|🍌 banana fruit|🍉 watermelon fruit|🍇 grapes fruit|🍓 strawberry fruit|🫐 blueberries fruit|🍒 cherries fruit|🍑 peach fruit|🥭 mango fruit|🍍 pineapple fruit|🥥 coconut fruit|🥝 kiwi fruit|🍅 tomato vegetable|🫒 olive fruit|🥑 avocado fruit|🍆 eggplant vegetable|🥔 potato vegetable|🥕 carrot vegetable|🌽 corn vegetable|🌶️ hot pepper spicy|🫑 bell pepper vegetable|🥒 cucumber vegetable|🥬 leafy green vegetable|🥦 broccoli vegetable|🧄 garlic vegetable|🧅 onion vegetable|🍄 mushroom vegetable|🥜 peanuts nut|🌰 chestnut nut|🍞 bread loaf|🥐 croissant bread|🥖 baguette bread|🫓 flatbread|🥨 pretzel bread|🥯 bagel bread|🥞 pancakes breakfast|🧇 waffle breakfast|🧀 cheese wedge|🍖 meat bone|🍗 poultry leg chicken meat|🥩 cut meat steak|🍳 cooking fried egg|🥓 bacon meat|🍔 hamburger burger|🍟 french fries|🍕 pizza slice|🌭 hot dog sausage|🥪 sandwich|🌮 taco mexican|🌯 burrito mexican|🫔 tamale mexican|🥙 stuffed flatbread falafel|🧆 falafel food|🥚 egg food|🍝 spaghetti pasta|🍜 steaming bowl ramen noodles|🍲 pot food stew|🍛 curry rice|🍚 cooked rice|🍙 rice ball onigiri|🍘 rice cracker|🍢 oden skewer food|🍣 sushi fish|🍱 bento box food|🍤 fried shrimp|🍥 fish cake swirl|🥮 moon cake|🍡 dango skewer sweets|🧁 cupcake dessert|🍧 shaved ice|🍨 ice cream dessert|🍦 soft ice cream|🥧 pie dessert|🍰 shortcake cake slice|🎂 birthday cake|🍮 custard dessert|🍭 lollipop candy|🍬 candy sweet|🍫 chocolate bar|🍿 popcorn snack|🍩 doughnut donut|🍪 cookie biscuit|🌰 chestnut|☕ hot beverage coffee tea|🍵 teacup tea|🧋 bubble tea boba|🍺 beer mug|🍻 clinking beer mugs cheers|🥂 clinking glasses|🍷 wine glass|🥃 tumbler whiskey glass|🍸 cocktail glass martini|🍹 tropical drink cocktail|🧉 mate drink|🍾 bottle popping cork champagne|🥤 cup straw soda drink|🧃 beverage box juice|🧊 ice cube|🥄 spoon|🍴 fork knife cutlery|🍽️ fork knife plate dining|🍶 sake bottle cup|🫗 pouring liquid",
  "🔥 fire flame hot|💥 collision boom explosion|💢 anger symbol mad|💦 sweat droplets|💧 droplet water|🌊 water wave ocean|☀️ sun sunny|🌤️ sun behind small cloud weather|⛈️ cloud lightning rain storm|🌩️ cloud lightning weather|❄️ snowflake cold winter|☃️ snowman winter|⛄ snowman without snow|🌨️ cloud snow weather|🌧️ cloud rain weather|🌦️ sun behind rain cloud weather|🌥️ sun behind large cloud weather|🌫️ fog weather|🌬️ wind blowing weather|🌪️ tornado cyclone|⚡ high voltage lightning|🔥 fire|✨ sparkles stars|⭐ star white medium|🌟 glowing star|💫 dizzy star|☄️ comet meteor|🪐 ringed planet saturn|🌙 crescent moon night|🌛 first quarter moon face|🌜 last quarter moon face|🌚 new moon face|🌕 full moon|🌖 waning gibbous moon|🌗 last quarter moon|🌘 waning crescent moon|🌑 new moon|🌒 waxing crescent moon|🌓 first quarter moon|🌔 waxing gibbous moon|🌞 sun face|🌝 full moon face|🌞 sunny sun|☁️ cloud weather|🌂 closed umbrella rain|☂️ umbrella rain|🌂 umbrella weather|🌈 rainbow weather|🌍 earth globe world|🌎 earth americas|🌏 earth asia|🌐 globe meridians internet|🗺️ world map|🌋 volcano eruption|🏔️ mountain snow|🏖️ beach sand umbrella|🏝️ island desert|🏜️ desert cactus|🌵 cactus plant|🎄 christmas tree|🌲 evergreen tree pine|🌳 deciduous tree|🌴 palm tree tropical|🌱 seedling plant grow|🌿 herb leaf plant|☘️ shamrock clover|🍀 four leaf clover luck|🎍 pine decoration japanese|🎋 tanabata tree bamboo|🍃 leaf fluttering|🍂 fallen leaves autumn|🍁 maple leaf autumn|🍄 mushroom fungus|🌾 sheaf rice plant|💐 bouquet flowers|🌷 tulip flower|🌹 rose flower|🥀 wilted flower|🌺 hibiscus flower|🌸 cherry blossom flower|🌼 blossom flower|🌻 sunflower flower",
  "🐶 dog face puppy|🐱 cat face kitty|🐭 mouse face|🐹 hamster face|🐰 rabbit face bunny|🦊 fox face|🐻 bear face|🐻‍❄️ polar bear snow|🐼 panda face|🐨 koala face|🐯 tiger face|🦁 lion face|🐮 cow face|🐷 pig face|🐸 frog face|🐵 monkey face|🙈 see no evil monkey|🙉 hear no evil monkey|🙊 speak no evil monkey|🐒 monkey|🐔 chicken hen|🐧 penguin bird|🐦 bird|🐤 baby chick bird|🐣 hatching chick bird|🐥 front-facing chick bird|🦆 duck bird|🦢 swan bird|🦉 owl bird night|🦤 dodo bird extinct|🪶 feather bird|🦩 flamingo bird pink|🦚 peacock bird|🦜 parrot bird|🐺 wolf face|🐗 boar pig wild|🐴 horse face|🦄 unicorn mythical|🐝 honeybee insect bee|🐛 bug caterpillar insect|🦋 butterfly insect|🐌 snail insect|🐞 lady beetle ladybug insect|🐜 ant insect|🦟 mosquito insect|🦗 cricket insect|🕷️ spider insect|🕸️ spider web|🦂 scorpion insect|🐢 turtle reptile|🐍 snake reptile|🦎 lizard reptile|🦖 sauropod dinosaur long neck|🦕 brachiosaurus dinosaur|🐙 octopus sea|🦑 squid sea|🦐 shrimp sea|🦞 lobster sea|🦀 crab sea|🐡 blowfish sea|🐠 tropical fish sea|🐟 fish sea|🐬 dolphin sea mammal|🐳 whale spouting sea|🐋 whale sea|🦈 shark sea predator|🐊 crocodile reptile|🐅 tiger big cat|🐆 leopard big cat|🦓 zebra|🦍 gorilla ape|🦧 orangutan ape|🐘 elephant|🦛 hippopotamus|🦏 rhinoceros|🐪 camel one hump|🐫 camel two humps|🦒 giraffe|🦘 kangaroo|🐃 water buffalo|🐂 ox bull|🐄 cow dairy|🐎 horse race|🐖 pig piggy|🐏 ram sheep|🐑 sheep ewe|🦙 llama|🐐 goat|🦌 deer stag|🐕 dog puppy|🐩 poodle dog|🦮 guide dog assistance|🐈‍⬛ black cat|🐈 cat kitty|🐓 rooster chicken|🦃 turkey bird|🦤 dodo bird|🦢 swan bird|🦩 flamingo|🕊️ dove bird peace|🐇 rabbit bunny|🦝 raccoon|🦨 skunk|🦡 badger|🦦 otter|🦥 sloth|🐁 mouse small|🐀 rat|🐿️ chipmunk squirrel|🦔 hedgehog"
].join("|");
const STANDARD_EMOJIS = STANDARD_EMOJI_TEXT.split("|").map((part) => {
  const bits = part.trim().split(/\s+/).filter(Boolean);
  return bits.length ? { char: bits[0], name: bits.slice(1).join(" ").toLowerCase() } : null;
}).filter(Boolean);
// ── Discord-style markdown (subset) + server emojis + role mentions ──
function emojiImg(animated, name, id, key) {
  return <img key={key} src={`https://cdn.discordapp.com/emojis/${id}.${animated ? "gif" : "png"}?size=64`} alt={`:${name}:`} title={`:${name}:`} className="inline-block w-5 h-5 align-[-0.3em] mx-0.5" loading="lazy" />;
}
function rolePill(roleId, rolesById, key) {
  const role = rolesById?.[roleId];
  const name = role?.name || "role";
  const colorNum = Number(role?.color || 0);
  const hex = colorNum ? `#${colorNum.toString(16).padStart(6, "0")}` : "";
  return (
    <span key={key} title={`@${name}`} className={`inline-flex items-center rounded-md px-1.5 py-px mx-0.5 text-[0.9em] font-bold border align-baseline ${hex ? "" : "bg-white/5 border-white/10 text-zinc-200"}`} style={hex ? { color: hex, borderColor: `${hex}66`, backgroundColor: `${hex}1f` } : undefined}>
      @{name}
    </span>
  );
}
function withEmojis(text, kp, rolesById = {}) {
  const parts = String(text).split(/(<a?:[A-Za-z0-9_~]+:\d+>|<@&\d{17,20}>)/g);
  return parts.map((seg, i) => {
    const m = seg.match(/^<(a?):([A-Za-z0-9_~]+):(\d+)>$/);
    if (m) return emojiImg(!!m[1], m[2], m[3], kp + "-" + i);
    const r = seg.match(/^<@&(\d{17,20})>$/);
    if (r) return rolePill(r[1], rolesById, kp + "-" + i);
    return <span key={kp + "-" + i}>{seg}</span>;
  });
}
let _hbRolesCache = null;
let _hbRolesPromise = null;
async function fetchHbRoles() {
  if (_hbRolesCache) return _hbRolesCache;
  if (!_hbRolesPromise) {
    _hbRolesPromise = apiFetch("/api/roles")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`);
        const arr = Array.isArray(d) ? d : (d?.roles || []);
        _hbRolesCache = Array.isArray(arr) ? arr : [];
        return _hbRolesCache;
      })
      .catch((e) => { _hbRolesPromise = null; throw e; });
  }
  return _hbRolesPromise;
}
const INLINE_RE = /(<a?:[A-Za-z0-9_~]+:\d+>)|(\*\*\*.+?\*\*\*)|(\*\*.+?\*\*)|(\*[^*\n]+?\*)|(_[^_\n]+?_)|(~~.+?~~)|(\|\|.+?\|\|)|(`[^`\n]+?`)|(\[([^\]]+?)\]\((https?:\/\/[^\s)]+)\))/g;
function renderInline(text, kp = "t", rolesById = {}) {
  const out = [];
  let last = 0; let m; let k = 0;
  INLINE_RE.lastIndex = 0;
  const pushPlain = (s) => { if (s) out.push(...withEmojis(s, kp + "-p" + (k++), rolesById)); };
  while ((m = INLINE_RE.exec(String(text))) !== null) {
    if (m.index > last) pushPlain(String(text).slice(last, m.index));
    const key = kp + "-i" + (k++);
    if (m[1]) { const em = m[1].match(/^<(a?):([A-Za-z0-9_~]+):(\d+)>$/); out.push(emojiImg(!!em[1], em[2], em[3], key)); }
    else if (m[2]) out.push(<strong key={key} className="text-zinc-100 font-bold">{withEmojis(m[2].slice(3, -3), key, rolesById)}</strong>);
    else if (m[3]) out.push(<strong key={key} className="text-zinc-100 font-bold">{withEmojis(m[3].slice(2, -2), key, rolesById)}</strong>);
    else if (m[4]) out.push(<em key={key} className="italic">{withEmojis(m[4].slice(1, -1), key, rolesById)}</em>);
    else if (m[5]) out.push(<em key={key} className="italic">{withEmojis(m[5].slice(1, -1), key, rolesById)}</em>);
    else if (m[6]) out.push(<span key={key} className="line-through opacity-70">{withEmojis(m[6].slice(2, -2), key, rolesById)}</span>);
    else if (m[7]) out.push(<span key={key} title="Spoiler — hover to reveal" className="bg-zinc-700/80 text-transparent hover:text-zinc-100 rounded px-1 transition-colors cursor-help select-none">{withEmojis(m[7].slice(2, -2), key, rolesById)}</span>);
    else if (m[8]) out.push(<code key={key} className="bg-white/[0.07] border border-white/10 rounded px-1.5 py-0.5 text-[0.85em] font-mono text-rose-200">{m[8].slice(1, -1)}</code>);
    else if (m[9]) out.push(<a key={key} href={m[11]} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:underline font-bold">{withEmojis(m[10], key, rolesById)}</a>);
    last = m.index + m[0].length;
  }
  if (last < String(text).length) pushPlain(String(text).slice(last));
  return out;
}
function RichBody({ text, rolesById = {} }) {
  const lines = String(text || "").split("\n");
  const blocks = [];
  let i = 0; let bk = 0;
  const isBlank = (l) => l.trim() === "";
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i++; continue; }
    const fence = line.match(/^\s*```/);
    if (fence) {
      const buf = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++;
      blocks.push(<pre key={bk++} className="bg-black/50 border border-white/10 rounded-xl p-3.5 text-[13px] font-mono text-zinc-200 overflow-x-auto whitespace-pre">{buf.join("\n")}</pre>);
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const lvl = h[1].length;
      const cls = lvl <= 1 ? "text-lg text-white font-extrabold mt-2" : lvl === 2 ? "text-base text-white font-extrabold mt-2" : "text-sm text-zinc-100 font-extrabold mt-1";
      blocks.push(<p key={bk++} className={cls}>{renderInline(h[2], "h" + bk, rolesById)}</p>);
      i++; continue;
    }
    if (/^\s*>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^\s*>\s?/, "")); i++; }
      blocks.push(<blockquote key={bk++} className="border-l-2 border-rose-500/60 bg-white/[0.03] rounded-r-xl px-3.5 py-2.5 text-zinc-300 text-sm leading-relaxed whitespace-pre-wrap break-words">{renderInline(buf.join("\n"), "q" + bk, rolesById)}</blockquote>);
      continue;
    }
    if (/^\s*([-*]|(\d+[.)]))\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*([-*]|(\d+[.)]))\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*([-*]|(\d+[.)]))\s+/, "")); i++; }
      blocks.push(
        <ul key={bk++} className="space-y-1.5">
          {items.map((it, ii) => <li key={ii} className="flex gap-2 text-zinc-300 text-sm leading-relaxed"><span className="text-rose-400 font-black shrink-0">•</span><span className="break-words">{renderInline(it, "li" + bk + "-" + ii, rolesById)}</span></li>)}
        </ul>
      );
      continue;
    }
    const buf = [];
    while (i < lines.length && !isBlank(lines[i]) && !/^\s*```/.test(lines[i]) && !/^#{1,4}\s+/.test(lines[i]) && !/^\s*>\s?/.test(lines[i]) && !/^\s*([-*]|(\d+[.)]))\s+/.test(lines[i])) { buf.push(lines[i]); i++; }
    blocks.push(<p key={bk++} className="text-zinc-400 text-sm leading-relaxed whitespace-pre-wrap break-words">{renderInline(buf.join("\n"), "p" + bk, rolesById)}</p>);
  }
  if (!blocks.length) return <p className="text-zinc-600 text-sm italic">No content in this section yet.</p>;
  return <div className="space-y-3">{blocks}</div>;
}

export default function HandbookSection({ area, heading = "Handbook", description = "", flush = false }) {
  const [docs, setDocs] = useState([]);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [activeSection, setActiveSection] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftSections, setDraftSections] = useState([]);
  const [saving, setSaving] = useState(false);
  const [pickerMode, setPickerMode] = useState(null); // server | standard | roles
  const pickerOpen = !!pickerMode;
  const [emojis, setEmojis] = useState(null);
  const [roles, setRoles] = useState([]);
  const [rolesById, setRolesById] = useState({});
  const [emojiSearch, setEmojiSearch] = useState("");
  const [roleSearch, setRoleSearch] = useState("");
  const focusRef = useRef(null);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch(`/api/handbooks?area=${encodeURIComponent(area)}`)
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`); return d; })
      .then((d) => { setDocs(Array.isArray(d.handbooks) ? d.handbooks : []); setCanEdit(!!d.canEdit); setError(null); })
      .catch((e) => setError(e.message || "Could not load handbooks."))
      .finally(() => setLoading(false));
  }, [area]);

  useEffect(() => { load(); }, [load]);

  // Roles are fetched once (module-cached) so <@&id> mentions in any
  // handbook render as colored role pills instead of raw code.
  useEffect(() => {
    let alive = true;
    fetchHbRoles()
      .then((arr) => { if (!alive) return; setRoles(arr); setRolesById(Object.fromEntries(arr.map((r) => [String(r.id), r]))); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const openDoc = useCallback(async (id) => {
    try {
      const r = await apiFetch(`/api/handbooks/${encodeURIComponent(id)}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.handbook) { notify(d.error || "Could not open this handbook", "error"); return; }
      setSelected(d.handbook);
      setCanEdit(!!d.canEdit);
      setActiveSection(0);
      setEditing(false);
    } catch (e) { notify(e.message, "error"); }
  }, []);

  // Auto-open the first handbook so the doc tabs have a selection.
  useEffect(() => {
    if (!selected && !loading && !error && docs.length > 0) openDoc(docs[0]._id);
  }, [docs, selected, loading, error, openDoc]);

  const startEdit = () => {
    if (!selected) return;
    setDraftTitle(selected.title || "");
    setDraftSections((selected.sections || []).map((s) => ({ ...s })));
    setEditing(true);
  };

  const createNew = async () => {
    const title = await promptAction({ title: "New handbook", message: `Create a handbook in ${heading}? You can add sections and content right after.`, placeholder: "Handbook title…", confirmText: "Create", required: true });
    if (!title) return;
    try {
      const r = await apiFetch("/api/handbooks", { method: "POST", body: JSON.stringify({ area, title }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.handbook) { notify(d.error || "Could not create the handbook", "error"); return; }
      notify("Handbook created — add your sections.", "success");
      setSelected(d.handbook);
      setDraftTitle(d.handbook.title || "");
      setDraftSections((d.handbook.sections || []).map((s) => ({ ...s })));
      setEditing(true);
      load();
    } catch (e) { notify(e.message, "error"); }
  };

  const saveEdit = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const r = await apiFetch(`/api/handbooks/${encodeURIComponent(selected._id)}`, { method: "PATCH", body: JSON.stringify({ title: draftTitle, sections: draftSections }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.handbook) { notify(d.error || "Could not save", "error"); return; }
      setSelected(d.handbook);
      setEditing(false);
      notify("Handbook saved.", "success");
      load();
    } catch (e) { notify(e.message, "error"); }
    finally { setSaving(false); }
  };

  const deleteDoc = async () => {
    if (!selected) return;
    if (!(await confirmAction({ title: "Delete this handbook?", message: `"${selected.title}" and all its sections will be permanently removed.`, confirmText: "Delete", danger: true }))) return;
    try {
      const r = await apiFetch(`/api/handbooks/${encodeURIComponent(selected._id)}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { notify(d.error || "Could not delete", "error"); return; }
      notify("Handbook deleted.", "success");
      setSelected(null);
      setEditing(false);
      load();
    } catch (e) { notify(e.message, "error"); }
  };

  const updSection = (i, field, val) => setDraftSections((prev) => prev.map((s, j) => (j === i ? { ...s, [field]: val } : s)));
  const addSection = () => setDraftSections((prev) => [...prev, { id: `s-${Date.now().toString(36)}-${prev.length}`, heading: "", body: "" }]);
  const removeSection = (i) => setDraftSections((prev) => prev.filter((_, j) => j !== i));
  const moveSection = (i, dir) => setDraftSections((prev) => {
    const j = i + dir;
    if (j < 0 || j >= prev.length) return prev;
    const next = [...prev];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });

  const loadEmojis = async () => {
    if (emojis !== null) return;
    try {
      const r = await apiFetch("/api/emojis");
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { notify(d.error || "Could not load server emojis", "error"); setPickerMode(null); return; }
      setEmojis(Array.isArray(d.emojis) ? d.emojis : []);
    } catch (e) { notify(e.message, "error"); setPickerMode(null); }
  };
  const ensureRoles = async () => {
    if (roles.length) return;
    try {
      const arr = await fetchHbRoles();
      setRoles(arr);
      setRolesById(Object.fromEntries(arr.map((r) => [String(r.id), r])));
    } catch (e) { notify(e.message || "Could not load roles", "error"); setPickerMode(null); }
  };
  const togglePicker = async (mode = "server") => {
    const next = pickerMode === mode ? null : mode;
    setPickerMode(next);
    if (next === "server") await loadEmojis();
    if (next === "roles") await ensureRoles();
  };

  const insertCode = (code) => {
    const t = focusRef.current;
    if (!t || !t.el) { notify("Click into a heading or text box first, then pick an emoji or role.", "error"); return; }
    const el = t.el;
    const start = typeof el.selectionStart === "number" ? el.selectionStart : el.value.length;
    const end = typeof el.selectionEnd === "number" ? el.selectionEnd : el.value.length;
    const val = el.value.slice(0, start) + code + el.value.slice(end);
    if (t.field === "heading") updSection(t.i, "heading", val); else updSection(t.i, "body", val);
    requestAnimationFrame(() => { el.focus(); try { el.setSelectionRange(start + code.length, start + code.length); } catch {} });
  };
  const insertEmoji = (em) => insertCode(em.animated ? `<a:${em.name}:${em.id}>` : `<:${em.name}:${em.id}>`);
  const visibleEmojis = (emojis || []).filter((e) => !emojiSearch.trim() || e.name.toLowerCase().includes(emojiSearch.trim().toLowerCase()));
  const visibleStandardEmojis = STANDARD_EMOJIS.filter((e) => { const q = emojiSearch.trim().toLowerCase(); return !q || e.name.includes(q) || e.char.includes(q); });
  const visibleRoles = roles.filter((r) => { const q = roleSearch.trim().toLowerCase(); return !q || String(r.name || "").toLowerCase().includes(q) || String(r.id).includes(q); });

  const sections = selected?.sections || [];
  const activeIdx = Math.min(activeSection, Math.max(0, sections.length - 1));
  const activeSec = sections[activeIdx];

  return (
    <div className={flush ? "" : "card p-5"}>
      <div className="flex items-start justify-between gap-3 flex-wrap mb-1">
        <h2 className="text-white font-extrabold flex items-center gap-2"><BookOpen className="w-5 h-5 text-rose-400" /> {heading}</h2>
        <div className="flex gap-2">
          <button onClick={load} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300" title="Refresh"><RefreshCw className="w-4 h-4" /></button>
          {canEdit && !editing && <button onClick={createNew} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-3.5 py-2 rounded-xl text-xs`}><Plus className="w-4 h-4" /> New handbook</button>}
        </div>
      </div>
      {description && <p className="text-zinc-500 text-xs mb-4">{description}</p>}
      {canEdit && !selected && !editing && <p className="text-zinc-600 text-[11px] mb-4">Administration can create and edit handbooks. Everyone with access to this page can read them.</p>}

      {!editing && docs.length > 0 && (
        <div className="flex gap-1.5 flex-wrap mb-4 border-b border-white/5 pb-3">
          {docs.map((d) => (
            <button key={d._id} onClick={() => openDoc(d._id)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 max-w-full ${selected && selected._id === d._id ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}><BookOpen className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{renderInline(d.title, "tab-" + d._id, rolesById)}</span></button>
          ))}
        </div>
      )}

      {selected && !editing && (
        <div>
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <h3 className="text-white font-extrabold text-xl break-words">{renderInline(selected.title, "doc-title", rolesById)}</h3>
              <p className="text-zinc-500 text-[11px] mt-1">Last updated {fmtD(selected.updatedAt)}{selected.updatedBy ? <> by <span className="font-mono">&lt;@{selected.updatedBy}&gt;</span></> : null} · {sections.length} section{sections.length === 1 ? "" : "s"}</p>
            </div>
            {canEdit && <button onClick={startEdit} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 px-3.5 py-2 rounded-xl text-xs`}><Pencil className="w-3.5 h-3.5" /> Edit</button>}
          </div>

          {sections.length === 0 ? (
            <p className="text-zinc-500 text-sm italic py-8 text-center">This handbook has no sections yet.{canEdit ? " Click Edit to add content." : ""}</p>
          ) : (
            <>
              <div className="flex gap-1.5 flex-wrap mt-4 mb-5">
                {sections.map((s, i) => (
                  <button key={s.id} onClick={() => setActiveSection(i)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 max-w-full ${i === activeIdx ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}><span className={i === activeIdx ? "text-rose-200 font-black" : "text-rose-400/70 font-black"}>{i + 1}.</span> <span className="truncate">{renderInline(s.heading, "sec-" + s.id, rolesById)}</span></button>
                ))}
              </div>
              {activeSec && (
                <div key={activeSec.id}>
                  <h4 className="text-white font-extrabold text-lg mb-3 flex items-baseline gap-2"><span className="text-rose-400/80 text-sm font-black">{activeIdx + 1}.</span> <span>{renderInline(activeSec.heading, "sec-h", rolesById)}</span></h4>
                  <RichBody text={activeSec.body} rolesById={rolesById} />
                  <div className="flex items-center gap-2 mt-6">
                    <button disabled={activeIdx === 0} onClick={() => setActiveSection(activeIdx - 1)} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 px-3 py-2 rounded-xl text-xs disabled:opacity-30`}>← Previous</button>
                    <button disabled={activeIdx >= sections.length - 1} onClick={() => setActiveSection(activeIdx + 1)} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 px-3 py-2 rounded-xl text-xs disabled:opacity-30`}>Next →</button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {selected && editing && (
        <div className="mt-2">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
            <p className="text-zinc-400 text-xs font-bold inline-flex items-center gap-1.5 flex-wrap"><Pencil className="w-3.5 h-3.5 text-rose-400" /> Editing — Discord-style markdown: <span className="text-zinc-500 font-normal">**bold** *italic* ~~strike~~ `code` &gt; quote - list ||spoiler|| [link](url) &lt;@&amp;…&gt; role</span></p>
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => togglePicker("server")} className={`${BTN} ${pickerMode === "server" ? "bg-rose-600 text-white" : "bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200"} px-3.5 py-2 rounded-xl text-xs`}><Smile className="w-3.5 h-3.5" /> Server emojis</button>
              <button onClick={() => togglePicker("standard")} className={`${BTN} ${pickerMode === "standard" ? "bg-rose-600 text-white" : "bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200"} px-3.5 py-2 rounded-xl text-xs`}><Sparkles className="w-3.5 h-3.5" /> Standard emojis</button>
              <button onClick={() => togglePicker("roles")} className={`${BTN} ${pickerMode === "roles" ? "bg-rose-600 text-white" : "bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200"} px-3.5 py-2 rounded-xl text-xs`}><AtSign className="w-3.5 h-3.5" /> Mention role</button>
              <button onClick={() => setEditing(false)} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 px-3.5 py-2 rounded-xl text-xs`}><Eye className="w-3.5 h-3.5" /> Preview</button>
              <button onClick={saveEdit} disabled={saving} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-3.5 py-2 rounded-xl text-xs`}><Save className="w-3.5 h-3.5" /> {saving ? "Saving…" : "Save handbook"}</button>
              <button onClick={deleteDoc} className={`${BTN} bg-rose-600/10 hover:bg-rose-600 border border-rose-600/30 text-rose-300 hover:text-white px-3.5 py-2 rounded-xl text-xs`}><Trash2 className="w-3.5 h-3.5" /> Delete</button>
            </div>
          </div>

          {pickerOpen && (
            <div className="border border-white/10 rounded-2xl p-3 mb-4 bg-black/40">
              <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                <div className="flex gap-1.5 flex-wrap">
                  <button onClick={() => togglePicker("server")} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${pickerMode === "server" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>Server emojis</button>
                  <button onClick={() => togglePicker("standard")} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${pickerMode === "standard" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>Standard emojis</button>
                  <button onClick={() => togglePicker("roles")} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${pickerMode === "roles" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>Mention role</button>
                </div>
                <input value={pickerMode === "roles" ? roleSearch : emojiSearch} onChange={(e) => (pickerMode === "roles" ? setRoleSearch(e.target.value) : setEmojiSearch(e.target.value))} placeholder={pickerMode === "roles" ? "Search roles…" : "Search emojis…"} className={`${INPUT} !w-52 ml-auto`} />
                <p className="text-[11px] text-zinc-500 basis-full">{pickerMode === "roles" ? "Click a role to insert its <@&…> mention at your cursor." : "Click into a heading/text box first, then click an emoji to insert it there."}</p>
              </div>
              {pickerMode === "roles" ? (
                visibleRoles.length === 0 ? (
                  <p className="text-zinc-500 text-sm italic py-4 text-center">{roles.length ? "No roles match your search." : "Loading roles…"}</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-56 overflow-y-auto pr-1">
                    {visibleRoles.map((r) => {
                      const hex = Number(r.color || 0) ? `#${Number(r.color).toString(16).padStart(6, "0")}` : "#71717a";
                      return (
                        <button key={r.id} onClick={() => insertCode(`<@&${r.id}>`)} title={`<@&${r.id}>`} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left cursor-pointer transition-colors min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: hex }} />
                          <span className="text-xs font-bold text-zinc-200 truncate">@{r.name}</span>
                          <span className="text-[10px] text-zinc-600 font-mono ml-auto shrink-0">{r.id}</span>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : pickerMode === "standard" ? (
                visibleStandardEmojis.length === 0 ? (
                  <p className="text-zinc-500 text-sm italic py-4 text-center">No standard emojis match your search.</p>
                ) : (
                  <div className="grid grid-cols-8 sm:grid-cols-12 gap-1 max-h-56 overflow-y-auto pr-1">
                    {visibleStandardEmojis.map((em, idx) => (
                      <button key={em.char + "-" + idx} onClick={() => insertCode(em.char)} title={`${em.char} ${em.name}`} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-center text-2xl leading-none">
                        {em.char}
                      </button>
                    ))}
                  </div>
                )
              ) : emojis === null ? (
                <p className="text-zinc-500 text-sm italic py-4 text-center">Loading server emojis…</p>
              ) : visibleEmojis.length === 0 ? (
                <p className="text-zinc-500 text-sm italic py-4 text-center">{emojis.length ? "No emojis match your search." : "This server has no custom emojis."}</p>
              ) : (
                <div className="grid grid-cols-8 sm:grid-cols-12 gap-1 max-h-52 overflow-y-auto pr-1">
                  {visibleEmojis.map((em) => (
                    <button key={em.id} onClick={() => insertEmoji(em)} title={`:${em.name}:`} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-center">
                      <img src={em.url} alt={`:${em.name}:`} className="w-8 h-8" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <label className="text-zinc-400 text-xs font-bold block mb-2">Handbook title</label>
          <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} placeholder="Handbook title…" className={`${INPUT} mb-5`} />
          <div className="space-y-4">
            {draftSections.map((s, i) => (
              <div key={s.id + "-" + i} className="border border-white/10 rounded-2xl p-4 bg-black/30">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-rose-400/80 text-xs font-black shrink-0">{i + 1}.</span>
                  <input value={s.heading} onChange={(e) => updSection(i, "heading", e.target.value)} onFocus={(e) => { focusRef.current = { i, field: "heading", el: e.target }; }} placeholder="Section heading… (emojis welcome)" className={`${INPUT} flex-1`} />
                  <button onClick={() => moveSection(i, -1)} disabled={i === 0} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 disabled:opacity-30 shrink-0" title="Move up"><ChevronUp className="w-4 h-4" /></button>
                  <button onClick={() => moveSection(i, 1)} disabled={i === draftSections.length - 1} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 disabled:opacity-30 shrink-0" title="Move down"><ChevronDown className="w-4 h-4" /></button>
                  <button onClick={() => removeSection(i)} className="p-2 rounded-lg bg-white/5 hover:bg-rose-600/20 text-rose-300 shrink-0" title="Remove section"><X className="w-4 h-4" /></button>
                </div>
                <textarea value={s.body} onChange={(e) => updSection(i, "body", e.target.value)} onFocus={(e) => { focusRef.current = { i, field: "body", el: e.target }; }} rows={7} placeholder={"Write this section…\n\n**bold**, *italic*, ~~strike~~, `code`, > quote, - list items, ||spoiler||, [link text](https://…)\nBlank line = new paragraph.\nUse the Mention role picker to insert <@&…> role mentions."} className={`${INPUT} resize-y leading-relaxed`} />
              </div>
            ))}
          </div>
          <button onClick={addSection} className={`${BTN} mt-4 w-full border border-dashed border-zinc-700 hover:border-rose-500/60 text-zinc-300 hover:text-white py-3 rounded-xl text-xs`}><Plus className="w-4 h-4" /> Add section</button>
        </div>
      )}

      {!selected && !editing && (
        loading ? (
          <p className="text-zinc-500 text-sm italic py-8 text-center">Loading handbooks…</p>
        ) : error ? (
          <p className="text-rose-400 text-sm py-8 text-center">Couldn’t load handbooks: {error}</p>
        ) : docs.length === 0 ? (
          <p className="text-zinc-500 text-sm italic py-8 text-center">No handbooks yet.{canEdit ? " Create the first one above." : ""}</p>
        ) : (
          <p className="text-zinc-600 text-xs italic py-2">Pick a handbook tab above to read it.</p>
        )
      )}
    </div>
  );
}
