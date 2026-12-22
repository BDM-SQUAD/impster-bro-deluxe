# IMPOSTER BRO DELUXE: Netlify-ready multiplayer

The Netlify configuration, serverless API and storage integration are included. No Node server setup, database account or environment variables are required. The online room game and the original single-device game are both included.

## Publish

**Use Netlify's Git-connected deployment**, which installs dependencies and builds Functions automatically:
1. Upload these files to a GitHub repository.
2. In Netlify, choose **Add new project → Import an existing project** and select the repository.
3. Deploy. Netlify reads `netlify.toml` automatically.
4. Share the site link with your friends. One creates a room, others join using the six-digit room code.

Important: Netlify Drop's simple drag-and-drop static upload is **not guaranteed to build or publish Functions**. This multiplayer version requires the Netlify Functions deployment, not only the HTML file.

## Limits

This is a small-room prototype, not a production-grade account service. The online version has nine categories, three modes, private words, individual votes and scores. The original one-device Deluxe version is at `/classic.html`. Each online round has one voting stage; the full multi-elimination and custom-word systems are not yet ported. Room data uses Netlify Blobs with strong reads and conditional writes, so very busy rooms may occasionally ask players to retry. Rooms expire after four hours without changes.
