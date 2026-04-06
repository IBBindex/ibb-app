# IBB — Index du Bonheur Brut

La météo émotionnelle de l'humanité en temps réel.

## Stack

- Next.js 14 (App Router)
- Supabase (base de données)
- Claude API (insights)
- Vercel (hébergement)

## Déploiement

### 1. Variables d'environnement

Sur Vercel, ajoute ces variables dans Settings → Environment Variables :

```
NEXT_PUBLIC_SUPABASE_URL=https://hiftidwckomqtlqipkbq.supabase.co
NEXT_PUBLIC_SUPABASE_KEY=sb_publishable__thxYz6vFm6rdovNyVduKQ_JO0kETgR
```

### 2. Connexion Vercel → GitHub

1. vercel.com → New Project
2. Importer le repo GitHub `ibb-app`
3. Ajouter les variables d'environnement
4. Deploy

## Structure

```
src/
  app/
    layout.tsx     → Meta + PWA
    page.tsx       → Page principale
  components/
    IBBApp.tsx     → App complète
public/
  manifest.json   → Installation iPhone (PWA)
```

## Installation iPhone

1. Ouvrir le lien dans Safari
2. Bouton partage → "Ajouter à l'écran d'accueil"
3. L'app se comporte comme une app native
