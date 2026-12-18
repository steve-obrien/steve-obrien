---
title: How we escape the context window
description: Problems inherit with memory management in LLM based context windows
date: 2026-11-17
status: published
readingTime: 4 min read
tags: [Intelligence, AI, Systems]
---

No matter how you look at it, LLM's have a rather dire handicap.

Whilst we are trying to promote agents and always on AI. That same AI is limited by effectively being a stateless machine.

Ultimately - silly stories(often promoted in the news) about AI going rogue, or escaping its boundaries or suddenly becoming conscious and having a will of its own, is due to context and "memory" being eroded.

LLM's have no memory - they just have previous instructions - essentially a very  large first prompt.  This is essentially the book of information you send it before you get a response.  Yes we can give it the ability to discover some of this context itself by looking up files and reading those in, and taking other such actions. But this just adds to the next stateless call (sending the conversation so far, plus any additional information added by the previous AI's call.

But, essentially, boils down to one text input can have one text output.   
You don't have a conversaion with an AI - each new message you send gets all the previous conversaion messages.  Without this it will forget.

Now the race is companies trying to build various "harnesses" these are standard coding tools and instructions that try to build a better first context window - text.  For example, for an effective AI agent in a business every request must include the business name, and instructions on what the business does.

This context window is limited - so you have to summarise.  
For example imagine an AI can only remember 10 things, in order to remember an 11th item you must summarise some into 1 thing.  This is called context compacting and various harnesses and models can do it.  But essentially it is asking for a written summary of what has happened so far.  

At first this seems ok - and it can work well.  But in complex evolving scenarios, like business operations in a changing world and evolving software and technology systems - this constant summarising can lead to problems. Summarizing the summaries. And this eventually erodes that context and this is when AI can loose the initial instructions or forget what it is supposed to be doing.  Fundamentally the AI is trying to match the most likely (most probable) text to the input text.  
  
Many agentic systems leave this up to the AI - the first instructions then a loop of AI updates it responds with "I need more information - I will call the search files function". A harness sees that request and calls the search files function and adds the response to the AI context window - this triggers the AI, so now the prompt is:

1. your instructions, 
2. The AI search request,
3. The returned file information

The AI now spots a file.  And performs various other things - perhaps writes code or what have you. Now at some point it needs to start collapsing that context and summarising.

You can see the initial instructions, what you must not do, can easily get watered down over time - and an AI can do the very thing you told it not to - as it has a huge mess - a harry potter novels worth of its own thought and various contradicting summaries.

A good harness would probably make sure the initial user instructions are always injected fresh, then the summary, then the new most recent information.  Or clearly state the summary - then the instructions.  But either way - you can see this is not memory.  This is a pale imitation of memory.

AI as human experts:  
We can imagine AI a bit like having a human expert that you can hand 100 pages of A4 to.  Now the human expert will read these 100 pages and then write the answer on the 101st page (or maybe on 20 pages 101-120 but we will keep 1 page answers for now).  
Then once he returns that to you he leaves and never returns and you have a new expert sat in the room - they have never met you and you have never met them, and they don't know the previous expert.  Now you can give this new expert 100 pages of A4 text but you need to include the work of the last expert or you will just get a similar response to what you already have.  

Thats a lot of work.  So you ask this next expert to summarise the 100 pages onto 99 pages. The task is completed - and you get a new expert in the room - now you give this expert the 99 pages plus the 101st page the first expert produced.

At first this works well - but you can see the problem.  Managing context is a huge pain.  Our expert attrition rate is just insane and we need a huge amount of work to bring the expert up to speed each time.

What is a humans context window?  It is nonsense really - we do not instantly forget.  We do sleep, and this does consolidate memories, some people argue this is equivalent - but it is not.  Whilst details of memory are sometimes trimmed deep understanding remains.  You would remember if you were repeating old ground.



This is particularly problematic for complex software systems that wont fit neatly into a context window.

Future AI will need the ability for its model and understanding to improve itself.  Rather than an understand of text that emulates knoweldge.  Text is the labels we all agree on for things - and this does encompass knoweldge but it is not understanding.

Written summaries fall short.  Every bug and rouge AI story is essentially based in this problem of context slowly getting summariezed away