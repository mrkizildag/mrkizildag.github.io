---
title: My first open source contribution, written by an agent
date: 2026-12-11
description: I let Claude pick a Hermes issue, fix it and get it upstream, and I didn't touch a thing.
---

I’ve been trying to get faster at programming by seeing how far I can push autonomous agents. How much can you hand off before it falls apart? At the time I was setting up my own [Hermes](https://github.com/NousResearch/hermes-agent) agent and kept running into small bugs. So the experiment kind of designed itself. Instead of fixing a Hermes bug myself, I’d let Claude do all of it, from picking the issue to getting the fix upstream, and see where it broke.

## How it went

I opened a chat and asked Claude to find a good first issue on the Hermes repo. It went through the open issues, compared a few, checked which ones someone was already working on, and picked two. Then it wrote a brief and started a new thread in [T3 Code](https://github.com/pingdotgg/t3code) to do the work. That thread is where everything happened, and I didn’t touch anything in it. I didn’t read the code, open the repo, or run a single test.

![A T3 Code thread titled 'hermes-agent: fix #156886 and…', waiting for 5 hours 4 minutes, linked to pull request 157765.](first-open-source-contribution/t3-thread.png "The T3 Code thread that did the work.")

One of the two issues turned out to have a fix in review already, so that one got dropped. The other was small but real. Hermes removes secrets from the environment before it starts child processes. For the dashboard login it removed the password but left the username behind. So any child process that loaded the login plugin saw a username with no password and printed a warning about a half-configured login. Nothing was actually broken, but everyone with a dashboard login got a confusing warning.

The agent first reproduced the bug on the latest code, so it knew the bug was real. Then it fixed it in the one place every child process goes through, instead of patching a single spot. It wrote a test that starts a real child process and checks the warning is gone, and made sure that test failed on the old code. Then two separate agents reviewed the change: one checked it against the plan, and the other tried to prove it was wrong. After that it opened the [pull request](https://github.com/NousResearch/hermes-agent/pull/157765), filled in the project’s template, and pinged two maintainers who had worked on those files.

All of that took about a day.

## Then nothing happened

That’s where the agent’s speed stopped mattering.

CI never ran. On GitHub, when a first-time contributor opens a pull request from a fork, the checks wait until a maintainer approves them, and nobody did. No reviews came in either. A week later the main branch had moved on and the PR needed updating, so the agent rebased it, re-ran the tests and pushed again.

![A GitHub Actions run for the pull request with status Failure after 12 days, annotated: This workflow run required approval but was not approved before it expired.](first-open-source-contribution/ci-expired.png "Twelve days in the queue, then the run expired without anyone approving it.")

At some point I asked it whether this project even accepts outside contributions, and whether I’d need a bigger change for anyone to notice. It went through the repo’s history and came back with an answer I didn’t expect. The maintainers mostly don’t merge outside pull requests. They “salvage” them instead: they copy your commits into their own branch, keep you as the author, and close your PR. It’s slow, and there’s a long queue.

That’s exactly what happened. A maintainer commented that my PR had been salvaged into a [bigger one](https://github.com/NousResearch/hermes-agent/pull/162153) together with another contributor’s fix, authorship kept. About three weeks after I opened the PR, both my commits, the fix and the test, were on main with my name on them. I actually noticed before the agent did. It checked, confirmed the commits were there, and closed my PR with a note pointing to them.

![The hermes-agent commit history on main, filtered to mrkizildag: two commits on Dec 9, 2026, the test and the fix, both authored by mrkizildag and committed by c2h5oh.](first-open-source-contribution/commits-on-main.png "Both commits on main: [the fix](https://github.com/NousResearch/hermes-agent/commit/f2556c68fb) and [the test](https://github.com/NousResearch/hermes-agent/commit/84c24611d1).")

So my first open source contribution is real and it’s in the project. I never wrote or read a line of it.

## How fast this changed

What gets me most is how short the gap is between this and how I used to work.

Three years ago I was writing all my code by hand.

A year and a half ago I was building a mobile app by copying code out of a chat window, pasting it into my editor, hoping it worked, and fixing it by hand when it didn’t. Claude Code existed, but it wasn’t mainstream yet and I didn’t know about it. GitHub Copilot was the main tool, if you had the limits for it.

Then Lovable got huge, and suddenly you could build real apps by describing them. Then I found Claude Code, and it was better again. When Opus 4.6 came out early this year, it was a game changer.

So in three years I went from writing code, to AI helping me write it, to agents writing it on their own while I do something else.

Three years ago, a first contribution like this would have meant weeks of reading someone else’s code before I dared to change anything. This time the code took a day, and the rest was waiting for a maintainer. Writing the code isn’t the slow part anymore.
