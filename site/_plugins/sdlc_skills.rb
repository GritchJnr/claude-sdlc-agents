# frozen_string_literal: true

require_relative "sdlc_sources"

# One site page per skill folder (ADR 0031, design C1). Reads skills/<name>/SKILL.md,
# the README Skills table and _data/skill-tldr.yml (ADR 0032), all read-only, and
# sets site.data.skills plus one page per skill at /skills/<name>/. The route comes
# from the folder name, never from front matter. Any problem raises through
# SdlcSources.fail!, so the build fails and names the culprit.
module SdlcSkills
  SKILLS_DIR = "skills"
  SKILL_FILE = "SKILL.md"
  SKILL_NAME = /\A[a-z0-9][a-z0-9._-]*\z/
  SKILL_COLUMNS = ["Skill", "Used by", "Does"].freeze
  TLDR_FILE = "_data/skill-tldr.yml"

  module_function

  def collapse(text)
    text.to_s.gsub(/\s+/, " ").strip
  end

  # Folders under skills/ that hold a SKILL.md, sorted by name (byte order).
  def folders(root)
    dir = File.join(root, SKILLS_DIR)
    SdlcSources.fail!("#{SKILLS_DIR}/ not found (looked in #{root})") unless File.directory?(dir)
    names = Dir.children(dir).select { |n| File.file?(File.join(dir, n, SKILL_FILE)) }.sort
    names.each do |n|
      next if n.match?(SKILL_NAME)
      SdlcSources.fail!("#{SKILLS_DIR}/#{n}: folder name must match #{SKILL_NAME.source} (lower case, no spaces)")
    end
    SdlcSources.fail!("#{SKILLS_DIR}/ has no skill folders with a #{SKILL_FILE}") if names.empty?
    names
  end

  # { "skill-name" => "Does cell" } from the README "## Skills" table.
  def readme_rows(root)
    md = SdlcSources.read_file(root, SdlcSources::README)
    text = SdlcSources.section(md, "Skills", SdlcSources::README)
    rows = SdlcSources.table(text, SKILL_COLUMNS, SdlcSources::README, "skills")
    rows.each_with_object({}) do |(skill, _used_by, does), h|
      h[SdlcSources.strip_code(skill).strip] = collapse(SdlcSources.strip_code(does))
    end
  end

  def tldr_data(site)
    data = site.data["skill-tldr"]
    unless data.is_a?(Hash)
      SdlcSources.fail!("#{TLDR_FILE} is missing or is not a mapping of skill name to text")
    end
    data
  end

  def load(site, root)
    names = folders(root)
    rows = readme_rows(root)
    tldr = tldr_data(site)

    names.each do |n|
      next if rows.key?(n)
      SdlcSources.fail!("#{SdlcSources::README}: table 'skills' has no row for skills/#{n}")
    end
    rows.each_key do |n|
      next if names.include?(n)
      SdlcSources.fail!("#{SdlcSources::README}: table 'skills' lists '#{n}' but skills/#{n}/#{SKILL_FILE} does not exist")
    end
    names.each do |n|
      v = tldr[n]
      SdlcSources.fail!("#{TLDR_FILE}: no entry for skill '#{n}'") unless tldr.key?(n)
      SdlcSources.fail!("#{TLDR_FILE}: entry for skill '#{n}' is not a string") unless v.is_a?(String)
      SdlcSources.fail!("#{TLDR_FILE}: entry for skill '#{n}' is blank") if collapse(v).empty?
    end
    tldr.each_key do |k|
      next if names.include?(k.to_s)
      SdlcSources.fail!("#{TLDR_FILE}: entry '#{k}' matches no skill folder")
    end

    names.map do |n|
      rel = "#{SKILLS_DIR}/#{n}/#{SKILL_FILE}"
      fm, body = SdlcSources.split_front_matter(SdlcSources.read_file(root, rel), rel)
      description = fm["description"].to_s.strip
      SdlcSources.fail!("#{rel}: front matter has no description") if description.empty?
      {
        "name" => n, "slug" => n, "file" => rel, "summary" => rows[n],
        "tldr" => collapse(tldr[n]), "description" => description, "body" => body
      }
    end
  end

  # README phase rows must each have a skill page.
  def check_phase_rows(site, skills)
    names = skills.map { |s| s["name"] }
    site.data["readme"]["phases"].each do |p|
      next if names.include?(p["skill"])
      SdlcSources.fail!("#{SdlcSources::README}: phase '#{p['number']} #{p['name']}' names skill '#{p['skill']}' but skills/#{p['skill']}/#{SKILL_FILE} does not exist")
    end
  end

  class Generator < Jekyll::Generator
    safe true
    priority :high

    def generate(site)
      root = SdlcSources.root_for(site)
      skills = SdlcSkills.load(site, root)
      SdlcSkills.check_phase_rows(site, skills)
      docs = SdlcSources.doc_index(site, root)
      doc_map = docs.transform_values { |d| d["route"] }
      taken = site.pages.map(&:url)
      skills.each do |s|
        route = "/skills/#{s['slug']}/"
        SdlcSources.fail!("skills/#{s['name']}: route #{route} is already taken by another page") if taken.include?(route)
        taken << route
      end
      site.data["skills"] = skills.map { |s| s.reject { |k, _| k == "body" } }
      skills.each do |s|
        html = SdlcSources.render_markdown(s["body"], File.dirname(s["file"]), site.config["repo_url"],
                                           doc_map: doc_map, baseurl: site.config["baseurl"].to_s)
        page = Jekyll::PageWithoutAFile.new(site, site.source, "skills/#{s['slug']}", "index.html")
        page.content = html
        page.data.merge!(
          "layout" => "skill",
          "title" => s["name"],
          "skill" => s.reject { |k, _| %w[body tldr description].include?(k) },
          "tldr" => s["tldr"],
          "render_with_liquid" => false
        )
        site.pages << page
      end
    end
  end
end
