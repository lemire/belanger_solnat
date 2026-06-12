#!/usr/bin/env python3
"""Génère search-index.json à partir des pages HTML du site.
Exécuter depuis le dossier site/ :  python3 build_search_index.py
Relancer après toute modification de contenu."""
import re, json, glob, html, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))

def strip(text):
    text = re.sub(r'<svg.*?</svg>', ' ', text, flags=re.S)   # diagrammes décoratifs
    text = re.sub(r'<[^>]+>', ' ', text)                      # autres balises
    text = html.unescape(text)
    text = text.replace(' ', ' ').replace(' ', ' ')
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def clean_heading(h):
    h = strip(h)
    h = re.sub(r'\s*#\s*$', '', h)            # enlève l'ancre « # »
    h = re.sub(r'^\s*\d+\.\s*', '', h)        # enlève le numéro de section
    return h.strip()

entries = []

def add(url, title, crumb, heading, text):
    text = text.strip()
    if not text and not heading:
        return
    entries.append({"u": url, "t": title, "c": crumb, "h": heading, "x": text[:2000]})

files = sorted(glob.glob('module*.html'), key=lambda x: int(re.search(r'\d+', x).group()))
files = ['index.html', 'commentaires.html'] + files + ['etudes-de-cas.html']

for f in files:
    s = open(f, encoding='utf-8').read()
    m_title = re.search(r'<h1[^>]*>(.*?)</h1>', s, re.S)
    title = strip(m_title.group(1)) if m_title else f
    m_eye = re.search(r'<p class="eyebrow">(.*?)</p>', s, re.S)
    crumb = strip(m_eye.group(1)) if m_eye else ('Accueil' if f == 'index.html' else 'Page')

    art = re.search(r'<article class="lecture-body">(.*?)</article>', s, re.S)
    if not art:
        # pages simples (accueil, commentaires) : une entrée principale…
        main = re.search(r'<main[^>]*>(.*?)</main>', s, re.S)
        main_html = main.group(1) if main else s
        add(f, title, crumb, '', strip(main_html))
        # …plus une entrée dédiée pour la présentation de l'auteur (accueil)
        auth = re.search(r'<section class="author".*?</section>', main_html, re.S)
        if auth:
            add(f + '#auteur', title, 'À propos de l’auteur',
                'Nicolas Bélanger — l’auteur', strip(auth.group(0)))
        continue

    body = art.group(1)
    heads = list(re.finditer(r'<h2[^>]*\bid="([^"]+)"[^>]*>(.*?)</h2>', body, re.S))
    if heads:
        intro = strip(body[:heads[0].start()])
        if intro:
            add(f, title, crumb, 'Présentation', intro)
    for i, h in enumerate(heads):
        hid = h.group(1)
        heading = clean_heading(h.group(2))
        seg_start = h.end()
        seg_end = heads[i + 1].start() if i + 1 < len(heads) else len(body)
        text = strip(body[seg_start:seg_end])
        add(f + '#' + hid, title, crumb, heading, text)

with open('search-index.json', 'w', encoding='utf-8') as out:
    json.dump(entries, out, ensure_ascii=False, separators=(',', ':'))

print(f"{len(entries)} entrées indexées dans search-index.json "
      f"({os.path.getsize('search-index.json')//1024} Ko)")
