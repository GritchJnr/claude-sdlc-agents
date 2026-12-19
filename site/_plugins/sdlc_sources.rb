# frozen_string_literal: true

require "json"
require "yaml"
require "cgi"
require "pathname"
require "kramdown"
require "kramdown-parser-gfm"

# Reads the plugin's own files from the repo root (read-only) and exposes them
# as site.data.* (ADR 0001, design C2). Phase, agent and pipeline pages are
# built on top of this data by later tickets.
#
# Any missing file or table raises, so the build fails and names the culprit.
module SdlcSources
  README = "README.md"
  PLUGIN = ".claude-plugin/plugin.json"
  MARKETPLACE = ".claude-plugin/marketplace.json"
  CONFIG = "config/sdlc.json"

  PHASE_COLUMNS = ["Phase", "Skill", "Agents, in order", "Gate"].freeze
  GATE_COLUMNS = ["Gate", "When", "How you approve"].freeze

  module_function

  def fail!(message)
    raise Jekyll::Errors::FatalException, "sdlc_sources: #{message}"
  end

  # Which ref generated GitHub source links point at: `main`, or the built commit on PR builds
  # (CI sets SITE_SOURCE_REF to github.sha). Anything else is refused, so it cannot reach an href.
  def source_ref
    ref = ENV.fetch("SITE_SOURCE_REF", "main")
    fail!("SITE_SOURCE_REF must be 'main' or a 40-character lowercase hex commit id, got #{ref.inspect}") unless ref.match?(/\A(main|[0-9a-f]{40})\z/)
    ref
  end

  def root_for(site)
    root = site.config.dig("sdlc_sources", "root")
    fail!("_config.yml is missing sdlc_sources.root") if root.nil? || root.to_s.empty?
    File.expand_path(root.to_s, site.source)
  end

  def read_file(root, rel)
    path = File.join(root, rel)
    fail!("#{rel} not found (looked in #{root})") unless File.file?(path)
    File.read(path, encoding: "UTF-8")
  end

  def read_json(root, rel)
    JSON.parse(read_file(root, rel))
  rescue JSON::ParserError => e
    fail!("#{rel} is not valid JSON: #{e.message}")
  end

  # Text under a "## <heading>" line, up to the next "## " heading.
  def section(md, heading, file)
    lines = md.lines
    start = lines.index { |l| l.chomp.rstrip == "## #{heading}" }
    fail!("#{file} has no '## #{heading}' section") if start.nil?
    body = lines[(start + 1)..] || []
    stop = body.index { |l| l.start_with?("## ") } || body.length
    body[0, stop].join
  end

  # Splits on unescaped pipes only; "\|" inside a cell becomes a literal "|".
  def cells(line)
    line.strip.sub(/\A\|/, "").sub(/\|\z/, "").split(/(?<!\\)\|/).map { |c| c.strip.gsub("\\|", "|") }
  end

  # Rows of the Markdown table whose header equals `columns`, as arrays of cells.
  def table(text, columns, file, name)
    lines = text.lines.map(&:chomp)
    head = lines.index { |l| l.start_with?("|") && cells(l) == columns }
    fail!("#{file}: table '#{name}' (columns #{columns.join(' | ')}) not found") if head.nil?
    rows = []
    lines[(head + 2)..].to_a.each do |l|
      break unless l.start_with?("|")
      rows << cells(l)
    end
    fail!("#{file}: table '#{name}' has no rows") if rows.empty?
    bad = rows.find { |r| r.length != columns.length }
    fail!("#{file}: table '#{name}' has a row with #{bad.length} cells, expected #{columns.length}") if bad
    rows
  end

  def kebab(name)
    name.downcase.gsub(/[^a-z0-9]+/, "-").gsub(/\A-+|-+\z/, "")
  end

  def strip_code(cell)
    cell.gsub("`", "")
  end

  def parse_phases(md)
    text = section(md, "Architecture", README)
    table(text, PHASE_COLUMNS, README, "phases").map do |phase, skill, agents, gate|
      m = phase.match(/\A(\d+)\s+(.+)\z/)
      fail!("#{README}: phase cell '#{phase}' is not '<number> <name>'") if m.nil?
      {
        "number" => m[1].to_i,
        "name" => m[2],
        "slug" => "#{m[1]}-#{kebab(m[2])}",
        "skill" => strip_code(skill),
        "agents" => agents,
        "gate" => gate
      }
    end
  end

  def parse_gates(md)
    text = section(md, "Gates (you decide)", README)
    table(text, GATE_COLUMNS, README, "gates").map do |gate, whn, approve|
      m = gate.match(/\A(G\d+)\s+(.+)\z/)
      fail!("#{README}: gate cell '#{gate}' is not 'G<n> <name>'") if m.nil?
      { "id" => m[1], "name" => m[2], "when" => whn, "approve" => approve }
    end
  end

  def parse_requirements(md)
    text = section(md, "Requirements", README)
    items = text.lines.grep(/\A\s*[-*]\s+/).map { |l| l.sub(/\A\s*[-*]\s+/, "").strip }
    fail!("#{README}: '## Requirements' has no bullet items") if items.empty?
    items
  end

  def parse_mermaid(md)
    text = section(md, "Architecture", README)
    m = text.match(/^```mermaid[ \t]*\n(.*?)^```/m)
    fail!("#{README}: no ```mermaid block under '## Architecture'") if m.nil?
    m[1]
  end

  def load(site)
    root = root_for(site)
    readme = read_file(root, README)
    data = {
      "plugin" => read_json(root, PLUGIN),
      "sdlc_config" => read_json(root, CONFIG),
      "readme" => {
        "mermaid" => parse_mermaid(readme),
        "phases" => parse_phases(readme),
        "gates" => parse_gates(readme),
        "requirements" => parse_requirements(readme)
      }
    }
    # marketplace.json arrives with a later ticket; absence is fine.
    data["marketplace"] = read_json(root, MARKETPLACE) if File.file?(File.join(root, MARKETPLACE))
    data["agents"] = parse_agents(root, data["sdlc_config"])
    data
  end

  # ---- Agent pages -------------------------------------------------------

  AGENTS_DIR = "agents"
  AGENT_FILE_NAME = /\A[a-z0-9][a-z0-9._-]*\.md\z/

  # One entry per agents/*.md, sorted by file name. The slug comes from the file
  # name (not from front matter) so a hostile `name` cannot shape a URL.
  def parse_agents(root, config)
    dir = File.join(root, AGENTS_DIR)
    fail!("#{AGENTS_DIR}/ not found (looked in #{root})") unless File.directory?(dir)
    files = Dir.children(dir).select { |f| f.end_with?(".md") }.sort
    fail!("#{AGENTS_DIR}/ has no .md files") if files.empty?
    files.each do |f|
      next if f.match?(AGENT_FILE_NAME)
      fail!("#{AGENTS_DIR}/#{f}: file name must match #{AGENT_FILE_NAME.source} (lower case, no spaces)")
    end
    agents = files.map { |f| parse_agent(root, "#{AGENTS_DIR}/#{f}", config) }
    seen = {}
    agents.each do |a|
      fail!("#{a['file']}: file name gives an empty page slug") if a["slug"].empty?
      if seen.key?(a["slug"])
        fail!("#{a['file']} and #{seen[a['slug']]} give the same page slug '#{a['slug']}'")
      end
      seen[a["slug"]] = a["file"]
    end
    agents
  end

  def split_front_matter(text, rel)
    m = text.match(/\A\uFEFF?---[ \t]*\r?\n(.*?)\r?\n---[ \t]*\r?\n(.*)\z/m)
    fail!("#{rel} has no YAML front matter") if m.nil?
    fm =
      begin
        YAML.safe_load(m[1])
      rescue Psych::Exception => e
        fail!("#{rel}: front matter is not valid YAML: #{e.message}")
      end
    fail!("#{rel}: front matter is not a mapping") unless fm.is_a?(Hash)
    [fm, m[2]]
  end

  def parse_agent(root, rel, config)
    fm, body = split_front_matter(read_file(root, rel), rel)
    base = File.basename(rel, ".md")
    name = fm["name"].to_s.strip
    name = base if name.empty?
    description = fm["description"].to_s.strip
    fail!("#{rel}: front matter has no description") if description.empty?
    model = (config["models"] || {})[name] || fm["model"]
    fail!("#{rel}: no model for '#{name}' in #{CONFIG} or front matter") if model.to_s.empty?
    agent = {
      "name" => name,
      "slug" => kebab(base),
      "file" => rel,
      "model" => model.to_s,
      "description" => description,
      "summary" => description.split(/\n[ \t]*\n|<example/).first.to_s.gsub(/\s+/, " ").strip,
      "body" => body
    }
    if name == "sdlc-implementer"
      agent["escalation"] = {
        "model" => config["escalationModel"].to_s,
        "after_failures" => config["escalateAfterFailures"].to_s
      }
    end
    agent
  end

  # ---- Phase pages -------------------------------------------------------

  # Phase 0 (Setup) is documented by the orchestrator skill, "sdlc".
  def skill_path(phase)
    "skills/#{phase['skill']}/SKILL.md"
  end

  def strip_front_matter(text)
    text.sub(/\A\uFEFF?---[ \t]*\r?\n.*?\r?\n---[ \t]*\r?\n/m, "")
  end

  TABLE_SEPARATOR = /\A\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*\z/

  # Marks which lines sit inside fenced code blocks.
  def fenced_flags(lines)
    fence = nil
    lines.map do |line|
      m = line.match(/\A {0,3}(`{3,}|~{3,})/)
      if m && fence.nil?
        fence = m[1]
        true
      elsif m && m[1][0] == fence[0] && m[1].length >= fence.length && line.strip == m[1]
        fence = nil
        true
      else
        !fence.nil?
      end
    end
  end

  # Marks lines that belong to a real Markdown table (a run of pipe lines that
  # includes a separator row). Pipes elsewhere are escaped so kramdown does not
  # turn prose like "done | failed" into a table.
  def table_flags(lines, fenced)
    flags = Array.new(lines.length, false)
    i = 0
    while i < lines.length
      if lines[i].include?("|") && !fenced[i]
        j = i
        j += 1 while j < lines.length && lines[j].include?("|") && !fenced[j]
        if (i...j).any? { |k| lines[k].include?("-") && lines[k].match?(TABLE_SEPARATOR) && lines[k].include?("|") }
          (i...j).each { |k| flags[k] = true }
        end
        i = j
      else
        i += 1
      end
    end
    flags
  end

  # Splits a line into [prose, code span, prose, code span, ..., prose], pairing
  # backticks the way kramdown does: a closing run is the next backtick run of the
  # same length, a lone backtick with whitespace on both sides (or at the start of a line, with whitespace after) is plain text, and a
  # backslash escapes one backtick. A different pairing would let a "<script>" that
  # kramdown reads as plain text be treated here as code and left unescaped.
  def split_code_spans(line)
    pieces = []
    buf = +""
    pos = 0
    while pos < line.length
      m = line.match(/`+/, pos)
      break if m.nil?
      run = m[0]
      start = m.begin(0)
      after = start + run.length
      if start > pos - 1 && start > 0 && line[start - 1] == "\\" && !(start > 1 && line[start - 2] == "\\")
        buf << line[pos...(start + 1)]
        pos = start + 1
        next
      end
      lone_in_spaces = run.length == 1 && (start.zero? || line[start - 1].match?(/\s/)) && after < line.length && line[after].match?(/\s/)
      close = lone_in_spaces ? nil : line.index(run, after)
      if close.nil?
        buf << line[pos...after]
        pos = after
        next
      end
      buf << line[pos...start]
      pieces << buf
      buf = +""
      pieces << line[start...(close + run.length)]
      pos = close + run.length
    end
    buf << line[pos..].to_s
    pieces << buf
    pieces
  end

  # Source HTML must never reach the page: outside code, "<" that starts a tag,
  # comment or declaration is escaped so kramdown shows it as text. Autolinks
  # (<https://...>, <mailto:...>) are left alone.
  def escape_source_html(md)
    lines = md.lines
    fenced = fenced_flags(lines)
    tables = table_flags(lines, fenced)
    lines.each_with_index.map do |line, n|
      next line if fenced[n]
      # Odd-indexed pieces are inline code spans and are kept verbatim.
      split_code_spans(line).each_with_index.map do |piece, i|
        next piece if i.odd?
        piece = piece.gsub(/<(?!(?:https?|mailto):[^\s>]*>)(?=[A-Za-z\/!?])/, "&lt;")
        # kramdown attribute lists ({: ...}, {:ref: ...}, {::ext}) could add
        # live attributes or extensions; backslash-escape so they show as text.
        piece = piece.gsub(/(?<!\\)\{(?=:)/, "\\\\{")
        piece = piece.gsub(/(?<!\\)\|/, "\\\\|") unless tables[n]
        piece
      end.join
    end.join
  end

  SAFE_HREF = %r{\A(?:https?://|mailto:|#)}i

  # Relative links resolve against the source file's directory. If the target is
  # a rendered doc (ADR 0013) the link stays on the site, under the base path,
  # and keeps its #fragment; otherwise it points at the file on GitHub. Anything
  # with another scheme (javascript:, data:) is neutralised.
  def rewrite_links(html, base_dir, repo_url, doc_map = {}, baseurl = "")
    html.gsub(/\b(href|src)="([^"]*)"/) do
      attr = Regexp.last_match(1)
      value = CGI.unescapeHTML(Regexp.last_match(2))
      target =
        if value.match?(SAFE_HREF)
          value
        elsif value.match?(/\A[a-z][a-z0-9+.\-]*:/i) || value.start_with?("//")
          "#"
        else
          path, frag = value.split("#", 2)
          resolved = Pathname.new(File.join(base_dir, path.to_s)).cleanpath.to_s
          if resolved.start_with?("..") || resolved.start_with?("/")
            "#"
          else
            url = doc_map[resolved] ? "#{baseurl.to_s.chomp('/')}#{doc_map[resolved]}" : "#{repo_url.to_s.chomp('/')}/blob/#{source_ref}/#{resolved}"
            frag ? "#{url}##{frag}" : url
          end
        end
      %(#{attr}="#{CGI.escapeHTML(target)}")
    end
  end

  # Defence in depth: whatever kramdown emits, no inline handler or style
  # attribute may survive into the page.
  def strip_unsafe_attributes(html)
    html.gsub(/<[a-zA-Z][^<>]*>/) do |tag|
      tag.gsub(/\s+(?:on[a-zA-Z]+|style)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, "")
    end
  end

  def render_skill(root, phase, repo_url, doc_map = {}, baseurl = "")
    rel = skill_path(phase)
    render_markdown(strip_front_matter(read_file(root, rel)), File.dirname(rel), repo_url, doc_map: doc_map, baseurl: baseurl)
  end

  # Source Markdown to safe HTML: escaped inline HTML, no attribute lists, no
  # Liquid, headings pushed down `header_offset` levels, relative links sent to
  # a rendered doc's site route or to GitHub. With `mark_external` (the cue
  # label) every link to github.com ends with the "leaves the site" cue (ADR 0013).
  def render_markdown(md, base_dir, repo_url, header_offset: 1, mark_external: false, doc_map: {}, baseurl: "")
    html = Kramdown::Document.new(
      escape_source_html(md),
      input: "GFM", smart_quotes: %w[apos apos quot quot], typographic_symbols: {}, hard_wrap: false,
      header_offset: header_offset
    ).to_html
    html = rewrite_links(strip_unsafe_attributes(html), base_dir, repo_url, doc_map, baseurl)
    mark_external ? mark_external_links(html, mark_external.to_s) : html
  end

  # "↗ GitHub" inside every link to github.com. The arrow is aria-hidden, the
  # word is text, so it is part of the link's accessible name. Same markup as
  # _includes/ext.html.
  def mark_external_links(html, label)
    cue = %(<span class="ext"><span aria-hidden="true">↗</span> #{CGI.escapeHTML(label)}</span>)
    html.gsub(%r{(<a\b[^>]*\shref="https://github\.com/[^"]*"[^>]*>)(.*?)</a>}m) { "#{Regexp.last_match(1)}#{Regexp.last_match(2)}#{cue}</a>" }
  end

  # Last line of defence for doc pages: whatever kramdown emitted, only the tags below
  # (what Markdown renders to, plus code highlighting) stay tags; anything else, such as
  # a stray <script>, is shown as text.
  SAFE_TAGS = %w[a abbr blockquote br code dd del div dl dt em h1 h2 h3 h4 h5 h6 hr li ol p pre span strong sub sup
                 table tbody td tfoot th thead tr ul].freeze
  def escape_stray_tags(html)
    html.gsub(%r{<(/?)([a-zA-Z][a-zA-Z0-9-]*)([^<>]*)>}) do |tag|
      SAFE_TAGS.include?(Regexp.last_match(2).downcase) ? tag : tag.sub("<", "&lt;").sub(/>\z/, "&gt;")
    end
  end

  # Code blocks and tables scroll sideways on narrow screens; a scrollable region
  # must be reachable by keyboard (axe: scrollable-region-focusable).
  def focusable_scrollers(html)
    html.gsub(/<(pre|table)(?=[\s>])/) { "<#{Regexp.last_match(1)} tabindex=\"0\"" }
  end

  # GFM task-list checkboxes are form controls with no label (axe: label). In a doc
  # they are source text, so they are shown as the "[x]" or "[ ]" the source wrote.
  def plain_task_boxes(html)
    html.gsub(%r{<input\b[^>]*\btype="checkbox"[^>]*/?>}) { |tag| tag.include?("checked") ? "[x] " : "[ ] " }
  end

  # ---- Doc pages (ADR 0013, design C21) -----------------------------------

  RUN_DOC_NAMES = %w[spec design plan signoff].freeze
  FEATURE_NAME = /\A[a-z0-9][a-z0-9-]*\z/
  ADR_DIR = "docs/adr"
  ADR_FILE = /\A\d{4}-[a-z0-9-]+\.md\z/

  # { "docs/adr/0006-x.md" => { route, kind, feature, path, title, md, source_url } }
  # for every rendered doc: spec/design/plan/signoff of each run that has a
  # walkthrough data file, and every ADR. interview.md and everything else is
  # not rendered. Fails if a title is missing or two docs share a title.
  def doc_index(site, root)
    index = {}
    features = (site.data["walkthrough"] || {}).keys.map(&:to_s).sort
    features.each do |feature|
      fail!("walkthrough data file '#{feature}' is not a valid run name (#{FEATURE_NAME.source})") unless feature.match?(FEATURE_NAME)
      RUN_DOC_NAMES.each do |name|
        rel = "docs/sdlc/#{feature}/#{name}.md"
        next unless File.file?(File.join(root, rel))
        index[rel] = doc_entry(site, root, rel, "/docs/sdlc/#{feature}/#{name}/", name, feature)
      end
    end
    adr_dir = File.join(root, ADR_DIR)
    if File.directory?(adr_dir)
      Dir.children(adr_dir).select { |f| f.match?(ADR_FILE) }.sort.each do |f|
        rel = "#{ADR_DIR}/#{f}"
        index[rel] = doc_entry(site, root, rel, "/docs/adr/#{f.delete_suffix('.md')}/", "adr", nil)
      end
    end
    titles = {}
    index.each do |rel, d|
      fail!("#{rel}: title '#{d['title']}' is also the title of #{titles[d['title']]}") if titles.key?(d["title"])
      titles[d["title"]] = rel
    end
    index
  end

  def doc_entry(site, root, rel, route, kind, feature)
    title, body = split_title(read_file(root, rel).gsub("\r\n", "\n"), rel)
    body = gfm_block_breaks(body)
    {
      "route" => route, "kind" => kind, "feature" => feature, "path" => rel, "title" => title, "md" => body,
      "source_url" => "#{site.config['repo_url'].to_s.chomp('/')}/blob/#{source_ref}/#{rel}"
    }
  end

  # GitHub shows a table (or a paragraph) that directly follows a heading, or a table that
  # directly follows a paragraph line. kramdown needs a blank line first, or the table is
  # shown as text. Docs are written for GitHub, so add the blank line (outside code fences).
  def gfm_block_breaks(md)
    lines = md.lines
    fenced = fenced_flags(lines)
    out = []
    lines.each_with_index do |line, n|
      prev = n.positive? ? lines[n - 1] : nil
      if prev && !fenced[n] && !fenced[n - 1] && !prev.strip.empty? && !line.strip.empty?
        heading_then_text = prev.match?(/\A {0,3}[#]{1,6}\s/)
        table_after_text = line.lstrip.start_with?("|") && !prev.lstrip.start_with?("|")
        out << "\n" if heading_then_text || table_after_text
      end
      out << line
    end
    out.join
  end

  # The first "# " line (outside code fences) is the page title; it is removed
  # from the body. Returns [plain title text, body markdown].
  def split_title(md, rel)
    lines = md.lines
    fenced = fenced_flags(lines)
    i = lines.each_index.find { |n| !fenced[n] && lines[n].match?(/\A# +\S/) }
    fail!("#{rel}: no '# ' title line") if i.nil?
    title_md = lines[i].sub(/\A# +/, "").strip
    # Rendered as a heading so a title like "0006. Foo" is not read as a list item.
    html = Kramdown::Document.new(
      escape_source_html("# #{title_md}\n"),
      input: "GFM", smart_quotes: %w[apos apos quot quot], typographic_symbols: {}, hard_wrap: false
    ).to_html
    title = CGI.unescapeHTML(html.gsub(/<[^>]*>/, "")).gsub(/\s+/, " ").strip
    fail!("#{rel}: the '# ' title line is empty") if title.empty?
    [title, (lines[0...i] + lines[(i + 1)..]).join]
  end

  # ---- Pipeline diagram (ADR 0002, design C3) -----------------------------

  MMDC_CONFIG = "mermaid.json"
  PUPPETEER_CONFIG = "puppeteer.json"
  MERMAID_CACHE = File.join(".jekyll-cache", "sdlc-mermaid")

  # Mermaid source to an inline SVG string via `mmdc`. Results are cached by the
  # SHA-256 of the source plus both config files. Any failure raises: there is
  # no fallback to showing the raw text.
  def render_mermaid(site, source)
    require "digest"
    require "fileutils"
    require "open3"
    require "tmpdir"
    configs = [MMDC_CONFIG, PUPPETEER_CONFIG].map do |f|
      path = File.join(site.source, f)
      fail!("#{f} not found in #{site.source}") unless File.file?(path)
      path
    end
    pkg = File.join(site.source, "node_modules", "@mermaid-js", "mermaid-cli", "package.json")
    fail!("@mermaid-js/mermaid-cli is not installed (run `npm ci` in site/)") unless File.file?(pkg)
    version = JSON.parse(File.read(pkg))["version"].to_s
    key = Digest::SHA256.hexdigest([source, version, *configs.map { |c| File.read(c) }].join("\0"))
    cache_dir = File.join(site.source, MERMAID_CACHE)
    cached = File.join(cache_dir, "#{key}.svg")
    return File.read(cached, encoding: "UTF-8") if File.file?(cached)

    svg = Dir.mktmpdir("sdlc-mermaid") do |tmp|
      input = File.join(tmp, "pipeline.mmd")
      output = File.join(tmp, "pipeline.svg")
      File.write(input, source)
      out, status = Open3.capture2e(
        "npx", "--no-install", "mmdc", "-i", input, "-o", output, "-b", "transparent",
        "-c", configs[0], "-p", configs[1], chdir: site.source
      )
      unless status.success? && File.file?(output)
        fail!("mermaid render (mmdc) failed for the README flowchart (exit #{status.exitstatus.inspect}). " \
              "Run `npm ci` in site/ first. Output:\n#{out}")
      end
      File.read(output, encoding: "UTF-8")
    end
    start = svg.index("<svg")
    fail!("mermaid render (mmdc) produced no <svg> element") if start.nil?
    svg = slim_svg(svg[start..].strip)
    FileUtils.mkdir_p(cache_dir)
    File.write(cached, svg)
    svg
  end

  SVG_MAX_BYTES = 60 * 1024
  SVG_DROP_ATTRS = [
    / font-style="normal"/, / font-weight="normal"/, / style=""/, / style=";"/,
    / data-(?:points|look|id|edge|et|node)="[^"]*"/, / class="text-inner-tspan"/,
    / (?:fill|stroke)="(?!none"|transparent"|url\()[^"]*"/
  ].freeze
  SVG_ROUND_ATTRS = %w[d points transform x y dy width height x1 y1 x2 y2 cx cy r rx ry].freeze

  # ADR 0008: strip what Mermaid adds that the site CSS replaces (its <style>,
  # noise and colour attributes), round coordinates, and guard the result.
  # Marker/element ids are never touched. A missed size guard is fixed by adding
  # attribute rules here, never by raising SVG_MAX_BYTES.
  def slim_svg(svg)
    out = svg.gsub(%r{<style\b[^>]*>.*?</style>}m, "")
    SVG_DROP_ATTRS.each { |re| out = out.gsub(re, "") }
    SVG_ROUND_ATTRS.each do |attr|
      out = out.gsub(/(\s#{attr}=")([^"]*)(")/) do
        pre, val, post = Regexp.last_match(1), Regexp.last_match(2), Regexp.last_match(3)
        pre + val.gsub(/-?\d+\.\d+/) { |n| n.to_f.round.to_s } + post
      end
    end
    fail!("mermaid SVG has no <svg element after slimming") unless out.include?("<svg")
    fail!("mermaid SVG still contains @font-face (the site uses system fonts only)") if out.include?("@font-face")
    if out.bytesize > SVG_MAX_BYTES
      fail!("mermaid SVG is #{out.bytesize} bytes, over the #{SVG_MAX_BYTES / 1024} KB limit; add attribute rules to slim_svg")
    end
    out
  end

  class Generator < Jekyll::Generator
    safe true
    priority :highest

    def generate(site)
      site.config["source_ref"] = SdlcSources.source_ref
      root = SdlcSources.root_for(site)
      docs = SdlcSources.doc_index(site, root)
      doc_map = docs.transform_values { |d| d["route"] }
      generate_doc_pages(site, docs, doc_map)
      SdlcSources.load(site).each { |key, value| site.data[key] = value }
      generate_phase_pages(site, doc_map)
      generate_agent_pages(site, doc_map)
      generate_pipeline_svg(site)
    end

    # ADR 0013: one page per rendered doc, route mirroring the repo path.
    def generate_doc_pages(site, docs, doc_map)
      return if docs.empty?
      label = site.data.dig("copy", "external", "github").to_s
      SdlcSources.fail!("_data/copy.yml external.github is missing") if label.empty?
      taken = site.pages.map(&:url)
      docs.each do |rel, d|
        SdlcSources.fail!("#{rel}: route #{d['route']} is already taken by another page") if taken.include?(d["route"])
        html = SdlcSources.render_markdown(
          d["md"], File.dirname(rel), site.config["repo_url"],
          header_offset: 0, mark_external: label, doc_map: doc_map, baseurl: site.config["baseurl"].to_s
        )
        html = SdlcSources.escape_stray_tags(SdlcSources.plain_task_boxes(SdlcSources.focusable_scrollers(html)))
        SdlcSources.fail!("#{rel}: a heading id clashes with the layout's id \"main\"") if html.match?(/\sid="main"/)
        page = Jekyll::PageWithoutAFile.new(site, site.source, d["route"].sub(%r{\A/}, "").chomp("/"), "index.html")
        page.content = html
        page.data.merge!(
          "layout" => "doc",
          "title" => d["title"],
          "width" => d["kind"] == "adr" ? "prose" : "wide",
          "doc" => d.reject { |k, _| %w[md title route].include?(k) },
          "render_with_liquid" => false
        )
        site.pages << page
        taken << d["route"]
      end
    end

    # Only sites that have a pipeline page need the diagram (and mmdc).
    def generate_pipeline_svg(site)
      return unless site.pages.any? { |p| p.respond_to?(:path) && p.path == "pipeline.html" }
      site.data["readme"]["pipeline_svg"] = SdlcSources.render_mermaid(site, site.data["readme"]["mermaid"])
    end

    def generate_agent_pages(site, doc_map = {})
      site.data["agents"].each do |agent|
        html = SdlcSources.render_markdown(agent["body"], File.dirname(agent["file"]), site.config["repo_url"],
                                           doc_map: doc_map, baseurl: site.config["baseurl"].to_s)
        page = Jekyll::PageWithoutAFile.new(site, site.source, "agents/#{agent['slug']}", "index.html")
        page.content = html
        page.data.merge!(
          "layout" => "agent",
          "title" => agent["name"],
          "agent" => agent.reject { |k, _| k == "body" },
          "render_with_liquid" => false
        )
        site.pages << page
      end
    end

    def generate_phase_pages(site, doc_map = {})
      root = SdlcSources.root_for(site)
      site.data["readme"]["phases"].each do |phase|
        html = SdlcSources.render_skill(root, phase, site.config["repo_url"], doc_map, site.config["baseurl"].to_s)
        page = Jekyll::PageWithoutAFile.new(site, site.source, "phases/#{phase['slug']}", "index.html")
        page.content = html
        page.data.merge!(
          "layout" => "phase",
          "title" => "Phase #{phase['number']}: #{phase['name']}",
          "phase" => phase,
          "render_with_liquid" => false
        )
        site.pages << page
      end
    end
  end
end
