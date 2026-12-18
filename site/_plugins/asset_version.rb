# frozen_string_literal: true

require "digest"

# Cache-busting for first-party assets. GitHub Pages serves CSS and JS with
# max-age=600, so unversioned URLs can pair new HTML with old CSS after a deploy.
# `{{ '/assets/css/site.css' | asset_url }}` gives `<baseurl>/assets/css/site.css?v=<hash>`
# where the hash is the first 10 hex characters of the file's SHA-256. It changes
# exactly when the file does, so every page links the same value for the same file.
module AssetVersion
  def asset_url(input)
    path = input.to_s
    site = @context.registers[:site]
    file = File.join(site.source, path.sub(%r{\A/}, ""))
    raise Jekyll::Errors::FatalException, "asset_url: #{path} not found at #{file}" unless File.file?(file)

    "#{site.baseurl}#{path}?v=#{Digest::SHA256.file(file).hexdigest[0, 10]}"
  end
end

Liquid::Template.register_filter(AssetVersion)
