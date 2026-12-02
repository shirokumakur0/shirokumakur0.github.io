---
layout: archive
title: "Sitemap"
description: "Pages and publications on Mitsuaki Obara's academic website."
permalink: /sitemap/
---

## Pages

- [Profile]({{ '/' | relative_url }})
- [Curriculum Vitae]({{ '/cv/' | relative_url }})
- [Publications]({{ '/publications/' | relative_url }})
- [Talks and Presentations]({{ '/talks/' | relative_url }})
- [News]({{ '/news/' | relative_url }})

## Publications

{% assign papers = site.publications | sort: 'order' %}
{% for paper in papers %}
- [{{ paper.title }}]({{ paper.url | relative_url }})
{% endfor %}

[XML sitemap]({{ '/sitemap.xml' | relative_url }})
