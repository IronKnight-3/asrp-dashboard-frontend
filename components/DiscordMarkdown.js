// Renders Discord-flavored markdown (the syntax staff type into the bot
// and changelog entries) as styled React elements - never raw HTML.
// Supports: **bold**, *italic*, ***bold+italic***, __underline__,
// ~~strike~~, `code`, ```code blocks```, ||spoilers||, > quotes,
// -# small subtext,
// - / * lists (one nesting level), 1. ordered lists, # headings,
// [links](url), bare URLs, <@user>/<@&role>/< #channel> mention chips,
// and server emojis <:name:id> / <a:name:id> via the Discord CDN.

const EMOJI_NAME_TO_ID = {
  Arkansas_Logo: "1576645425304183095", WIFI: "1509564205131628704",
  _active: "1516101614229000212", _offline: "1516101632419561643",
  announcement: "1509563789992005652", arrow_right: "1515840416107466853",
  check_mark: "1515840419848786012", cheers: "1515840421727834214",
  cmgt: "1516048706707914903", confetti: "1515840427251597332",
  developerr: "1516086278142300210", directive: "1516048006699548794",
  divider_White: "1482034782891147435", document: "1515840428996562946",
  dot: "1515840430938259588", dot_Blue: "1516055559219187732",
  folder: "1509564562322751719", hazard: "1516053028258451456",
  id_card: "1515840433547116685", internet: "1509564951487057970",
  members: "1509563971190001764", partnerships: "1516048354449031281",
  plane: "1515840437091303557", roblox: "1509564878560690356",
  robux: "1515840439452696586", shield: "1509567078250582056",
  staff: "1535976101682090005", checkmark: "1515840419848786012",
};
const EMOJI_RE = /^<(a)?:([A-Za-z0-9_]+):(\d+)>/;
const MENTION_RE = /^<@([!&]?)(\d+)>/;
const CHANNEL_RE = /^<#(\d+)>/;
const LINK_RE = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/;
const QUOTE_CLS = "border-l-4 border-zinc-600 pl-3 text-zinc-300";
const CODE_CLS = "bg-black/50 border border-white/10 rounded-md px-1.5 py-0.5 font-mono text-[13px] text-zinc-100";
const LINK_CLS = "text-sky-400 hover:underline break-words";

function parseInline(text, depth = 0) {
  if (!text) return [];
  if (depth > 6) return [text];
  const nodes = [];
  let i = 0;
  let buf = "";
  let key = 0;
  const flush = () => { if (buf) { nodes.push(buf); buf = ""; } };

  const wraps = [
    ["***", (c, k) => <strong key={k}><em>{c}</em></strong>],
    ["**", (c, k) => <strong key={k}>{c}</strong>],
    ["__", (c, k) => <u key={k}>{c}</u>],
    ["~~", (c, k) => <s key={k}>{c}</s>],
    ["||", (c, k) => <span key={k} title="Spoiler - hover/click to reveal" className="bg-zinc-600/70 hover:bg-zinc-600/40 text-transparent hover:text-white rounded px-1 transition-colors cursor-pointer select-none">{c}</span>],
    ["*", (c, k) => <em key={k}>{c}</em>],
  ];

  while (i < text.length) {
    const ch = text[i];
    const rest = text.slice(i);

    if (ch === "`") {
      const end = text.indexOf("`", i + 1);
      if (end > i) {
        flush();
        nodes.push(<code key={key++} className={CODE_CLS}>{text.slice(i + 1, end)}</code>);
        i = end + 1;
        continue;
      }
    }

    if (ch === ":") {
      const m = rest.match(/^:([A-Za-z0-9_]+):/);
      if (m && EMOJI_NAME_TO_ID[m[1]]) {
        flush();
        nodes.push(
          <img key={key++} src={`https://cdn.discordapp.com/emojis/${EMOJI_NAME_TO_ID[m[1]]}.png?size=96`} alt={`:${m[1]}:`} title={`:${m[1]}:`} loading="lazy" draggable={false} className="inline-block h-[1.375em] w-[1.375em] align-[-0.25em] mx-[1px]" />
        );
        i += m[0].length;
        continue;
      }
    }

    if (ch === "<") {
      let m = rest.match(EMOJI_RE);
      if (m) {
        flush();
        const animated = m[1] === "a";
        nodes.push(
          <img key={key++} src={`https://cdn.discordapp.com/emojis/${m[3]}.${animated ? "gif" : "png"}?size=96`} alt={`:${m[2]}:`} title={`:${m[2]}:`} loading="lazy" draggable={false} className="inline-block h-[1.375em] w-[1.375em] align-[-0.25em] mx-[1px]" />
        );
        i += m[0].length;
        continue;
      }
      m = rest.match(MENTION_RE);
      if (m) {
        flush();
        const isRole = m[1] === "&";
        nodes.push(<span key={key++} className={`rounded px-1 font-medium ${isRole ? "bg-rose-500/30 text-rose-100" : "bg-indigo-500/30 text-indigo-100"}`}>@{isRole ? "role" : "user"}</span>);
        i += m[0].length;
        continue;
      }
      m = rest.match(CHANNEL_RE);
      if (m) {
        flush();
        nodes.push(<span key={key++} className="rounded px-1 font-medium bg-zinc-700/60 text-zinc-100">#channel</span>);
        i += m[0].length;
        continue;
      }
    }

    let handled = false;
    for (const [delim, wrap] of wraps) {
      if (rest.startsWith(delim)) {
        // Single * must not eat the second char of a failed ** pair.
        if (delim === "*" && rest.startsWith("**")) continue;
        const end = text.indexOf(delim, i + delim.length);
        if (end > i + delim.length) {
          flush();
          nodes.push(wrap(parseInline(text.slice(i + delim.length, end), depth + 1), key++));
          i = end + delim.length;
          handled = true;
          break;
        }
      }
    }
    if (handled) continue;

    if (ch === "[") {
      const m = rest.match(LINK_RE);
      if (m) {
        flush();
        nodes.push(<a key={key++} href={m[2]} target="_blank" rel="noopener noreferrer" className={LINK_CLS}>{parseInline(m[1], depth + 1)}</a>);
        i += m[0].length;
        continue;
      }
    }

    if (ch === "h" && (rest.startsWith("http://") || rest.startsWith("https://"))) {
      const m = rest.match(/^https?:\/\/[^\s<]+/);
      if (m) {
        flush();
        let url = m[0];
        let suffix = "";
        const trail = url.match(/[.,;:!?)]+$/);
        if (trail && url.length > trail[0].length) { suffix = trail[0]; url = url.slice(0, -suffix.length); }
        nodes.push(<a key={key++} href={url} target="_blank" rel="noopener noreferrer" className={LINK_CLS}>{url}</a>);
        buf += suffix;
        i += m[0].length;
        continue;
      }
    }

    if (ch === "\\" && i + 1 < text.length && "\\`*_~|<>[]()#".includes(text[i + 1])) {
      buf += text[i + 1];
      i += 2;
      continue;
    }

    buf += ch;
    i++;
  }
  flush();
  return nodes;
}

function inlineLines(buf) {
  return buf.map((l, ix) => (
    <span key={ix}>
      {ix > 0 && <br />}
      {parseInline(l)}
    </span>
  ));
}

function renderList(items, key) {
  const base = Math.min(...items.map((x) => x.indent));
  const groups = [];
  for (const it of items) {
    if (it.indent <= base || groups.length === 0) groups.push({ content: it.content, subs: [] });
    else groups[groups.length - 1].subs.push(it.content);
  }
  return (
    <ul key={key} className="list-disc ml-6 space-y-0.5">
      {groups.map((g, ix) => (
        <li key={ix}>
          {parseInline(g.content)}
          {g.subs.length > 0 && (
            <ul className="list-disc ml-5 mt-0.5 space-y-0.5">
              {g.subs.map((s, si) => <li key={si}>{parseInline(s)}</li>)}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

const LIST_RE = /^\s{0,4}[-*]\s*\S/;
const OL_RE = /^\s*\d+[.)]\s+\S/;
const HR_RE = /^\s*---+\s*$|^\s*\*\*\*+\s*$/;
// Discord subtext: a line starting with -# renders small and grey.
// Must be checked BEFORE lists - "-#" otherwise parses as a "-" bullet.
const SUBTEXT_RE = /^\s*-#\s?(.*)$/;
function startsBlock(l) {
  return /^\s*```/.test(l) || /^\s*#{1,3}\s+/.test(l) || /^\s*>\s?/.test(l) || SUBTEXT_RE.test(l) || (LIST_RE.test(l) && !HR_RE.test(l)) || OL_RE.test(l) || HR_RE.test(l);
}

export default function DiscordMarkdown({ text = "" }) {
  const lines = String(text).replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  let bkey = 0;
  const isBlank = (l) => /^\s*$/.test(l);

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i++; continue; }

    if (/^\s*```/.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++;
      blocks.push(<pre key={bkey++} className="bg-black/50 border border-white/10 rounded-lg p-3 font-mono text-[13px] leading-relaxed overflow-x-auto whitespace-pre text-zinc-100">{buf.join("\n")}</pre>);
      continue;
    }

    if (/^\s*>>>/.test(line)) {
      const buf = [line.replace(/^\s*>>>\s?/, "")];
      i++;
      while (i < lines.length) { buf.push(lines[i]); i++; }
      blocks.push(<blockquote key={bkey++} className={QUOTE_CLS}>{inlineLines(buf)}</blockquote>);
      break;
    }

    if (SUBTEXT_RE.test(line)) {
      const buf = [];
      while (i < lines.length && SUBTEXT_RE.test(lines[i])) {
        buf.push(lines[i].match(SUBTEXT_RE)[1]);
        i++;
      }
      blocks.push(<p key={bkey++} className="text-[12px] leading-snug text-zinc-500">{inlineLines(buf)}</p>);
      continue;
    }

    const hm = line.match(/^\s*(#{1,3})\s+(.+)$/);
    if (hm) {
      const lvl = hm[1].length;
      if (lvl === 1) blocks.push(<h3 key={bkey++} className="text-[22px] font-extrabold text-white leading-snug">{parseInline(hm[2])}</h3>);
      else if (lvl === 2) blocks.push(<h4 key={bkey++} className="text-[18px] font-bold text-white leading-snug">{parseInline(hm[2])}</h4>);
      else blocks.push(<h5 key={bkey++} className="text-[15px] font-bold text-white leading-snug">{parseInline(hm[2])}</h5>);
      i++;
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && !isBlank(lines[i]) && /^\s*>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      blocks.push(<blockquote key={bkey++} className={QUOTE_CLS}>{inlineLines(buf)}</blockquote>);
      continue;
    }

    if (HR_RE.test(line)) {
      blocks.push(<hr key={bkey++} className="border-white/10" />);
      i++;
      continue;
    }

    if (LIST_RE.test(line)) {
      const items = [];
      while (i < lines.length && LIST_RE.test(lines[i]) && !HR_RE.test(lines[i])) {
        const m = lines[i].match(/^(\s*)[-*]\s*(.+)$/);
        items.push({ indent: m[1].length, content: m[2] });
        i++;
      }
      blocks.push(renderList(items, bkey++));
      continue;
    }

    if (OL_RE.test(line)) {
      const items = [];
      while (i < lines.length && OL_RE.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""));
        i++;
      }
      blocks.push(<ol key={bkey++} className="list-decimal ml-6 space-y-0.5">{items.map((c, ix) => <li key={ix}>{parseInline(c)}</li>)}</ol>);
      continue;
    }

    const buf = [];
    while (i < lines.length && !isBlank(lines[i]) && !startsBlock(lines[i])) {
      buf.push(lines[i]);
      i++;
    }
    if (buf.length) blocks.push(<p key={bkey++}>{inlineLines(buf)}</p>);
    else i++; // safety: never spin
  }

  return <div className="text-[15px] leading-[1.625] text-zinc-200 space-y-2.5">{blocks}</div>;
}
