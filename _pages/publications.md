---
layout: archive
title: "Publications"
description: "Journal articles and conference proceedings by Mitsuaki Obara, with links to published papers and preprints."
permalink: /publications/
author_profile: true
---

{% for category in site.publication_category %}
  {% assign papers = site.publications | where: "category", category[0] | sort: "order" %}
  {% if papers.size > 0 %}
<section class="publication-category" aria-labelledby="{{ category[0] | escape }}">
  <h2 id="{{ category[0] | escape }}">{{ category[1].title | escape }}</h2>
  <ol class="publication-list">
    {% for paper in papers %}
    <li class="publication-list__item">
      {% include publication-entry.html publication=paper %}
    </li>
    {% endfor %}
  </ol>
</section>
  {% endif %}
{% endfor %}
