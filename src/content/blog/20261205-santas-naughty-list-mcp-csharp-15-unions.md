---
title: "Santa's Naughty List MCP: C# 15 Unions in .NET 11"
date: 2026-12-05T00:00:00Z
permalink: santas-naughty-list-mcp-csharp-15-unions
description: 'I built Santa a .NET 11 MCP server so his elves can ask AI about the naughty list, then used C# 15 unions to turn a runtime crash into a build error.'
summary: 'A tour of a C# MCP server for Santa’s naughty list, and why C# 15 unions turn a runtime crash into a compile-time error.'
excerpt: 'I built Santa a .NET 11 MCP server for the naughty list, then used C# 15 unions so the elves never crash it.'
tags:
  - csharp
  - dotnet
  - Unions
  - MCP
  - AI
categories:
  - Development
image: /og/santas-naughty-list-mcp-csharp-15-unions.png
---

> This is my entry for [C# Advent 2026](https://csadvent.christmas/)! Take a moment to check out all the other great articles from the community.

I have a secret that I probably shouldn't share. But I'm going to share it with you anyway, because I love you.

I've been doing a little consulting on the side, and I picked up a big client. The big man in red himself. Mr. Santa Claus.

Little do people know, Santa runs his entire workshop on .NET. And Santa doesn't wait for LTS. He's always on the latest and greatest, and he just heard that .NET 11 dropped.

So we had two goals for the engagement:

1. Get the elves using AI. Everybody's talking about AI, so how would an elf use it day-to-day? To figure out who's naughty and who's nice, obviously.
2. Upgrade the workshop to .NET 11 and start using one of the shiny new toys: **C# 15 unions**.

We did both, and the result is Santa's new MCP server. Let me give you the tour.

<iframe width="854" height="480" src="https://www.youtube.com/embed/dCU1P7wNfMU" frameborder="0" allowfullscreen></iframe>

## How the elves ask

MCP (the [Model Context Protocol](https://modelcontextprotocol.io/)) is how an AI agent finds and calls tools that live outside of it. The elf asks Claude a question. Claude calls my .NET 11 server over standard input/output. The server looks up Santa's list and hands back the answer.

![Diagram: an elf asks Claude, Claude calls the NaughtyListMcp .NET 11 server over stdio, and the server reads Santa's list. Two tools: check_naughty_list and pull_list](/images/20261205-naughty-list-architecture.png)

The server has two tools:

- `check_naughty_list` looks up one person.
- `pull_list` pulls the entire list. (We're not calling that one. I can't show you the list. That's against my NDA.)

I'm using Claude Code for the demo, but nothing about the server is Claude-specific. ChatGPT, Claude Desktop, or any agent that speaks MCP would work the same way. And for the demo, I locked the session down so it has _only_ the naughty list tools. It can't read the code or the list file. It has to ask the server, just like an elf would.

## Checking the list (twice)

Let's ask some questions.

![Claude Code calling the naughty-list MCP server: Leo is naughty, Dante needs Santa's approval, Rudolph is not on the list, and Kevin G. needs Santa's approval](/images/20261205-naughty-list-demo.jpg)

- **Imani** is on the nice list. Santa's bringing a plush North Pole server rack. Good job, Imani. I'm proud of you.
- **Leo** is naughty. The reason? Leo used tabs _and_ spaces in the same file. Leo, brother, you know better than that.
- **Dante** has no decision yet. Santa has to approve it first. The note says all of Dante's unit tests just `assert true`. That's not great.
- **Rudolph** isn't on the list at all. Rudolph is a reindeer, not a person, and reindeer can't be naughty or nice. (He's staff.)

And then, because who wouldn't want to peek at their own entry...

- **Kevin G.** has no decision yet. Santa has to approve it first. The note: "Shipped to prod on a Friday, but fixed it before dinner."

Look, Microsoft asked me to work on 365 this one time, and I swear I didn't mean to take down the entire universe that afternoon. But I got it fixed! Things happen.

Ok, no more peeking at the naughty list. Let's look at how this works.

## Building an MCP server in C#

If you've never built an MCP server in .NET, it's pretty straightforward.

Step one is the right NuGet package: `ModelContextProtocol`, from the official [MCP C# SDK](https://github.com/modelcontextprotocol/csharp-sdk).

```xml
<PropertyGroup>
  <TargetFramework>net11.0</TargetFramework>
</PropertyGroup>

<ItemGroup>
  <PackageReference Include="Microsoft.Extensions.Hosting" Version="11.0.0" />
  <PackageReference Include="ModelContextProtocol" Version="2.4.0" />
</ItemGroup>
```

Step two is `Program.cs`. Remember, this is .NET, so it's all dependency injection:

```csharp
var builder = Host.CreateApplicationBuilder(args);

// stdout carries the MCP protocol, so all logs go to stderr.
builder.Logging.AddConsole(o => o.LogToStandardErrorThreshold = LogLevel.Trace);

builder.Services
    .AddMcpServer()
    .WithStdioServerTransport()
    .WithToolsFromAssembly();

await builder.Build().RunAsync();
```

`WithStdioServerTransport()` means it all runs at the command line. `WithToolsFromAssembly()` tells the server to go find the tools in this assembly.

> **Watch out:** With the stdio transport, standard output _is_ the protocol. If your logs go to stdout, they get mixed into the JSON the agent is reading. Send them to stderr. Ask me how I know.

Step three is the tools themselves:

```csharp
[McpServerToolType]
public static class NaughtyList
{
    [McpServerTool(Name = "check_naughty_list"),
     Description("Check whether a person is on Santa's nice or naughty list.")]
    public static CallToolResult CheckNaughtyList(
        [Description("The person's name, such as \"Kevin G.\" or \"Kevin\".")] string name)
    {
        var result = Lookup(name);
        return Text(Describe(result), isError: result is NotFound);
    }
}
```

When the app loads, the server finds the `[McpServerToolType]` class and enumerates the tools in it.

Here's the thing: those `Description` attributes are all the agent ever sees. They tell the agent what the tool does and what each parameter means. When I ask "tell me about Kevin G.," the agent is smart enough to figure out it should call `check_naughty_list` and pass in `Kevin G.`. Your descriptions _are_ the prompt. Write them like it.

And one of the cool things in this new version of the server is that `CheckResult` is now a union.

## Open types vs closed types

When we talk about unions, we're really talking about **open** types versus **closed** types.

![Open vs closed: an abstract record, interface, or enum lets anyone add a case, so the compiler can't know every case and you need a default arm that throws. A union is a closed list of types, so the compiler knows every case and you need no default arm](/images/20261205-open-vs-closed.png)

An open type is something like an abstract record, an interface, or an enum. Anyone can add a new case, so the compiler can't know every case. Your switch needs a default arm that throws, and you hope it never runs.

A union is a closed list of types. The compiler knows every case, so it can check your switch for you.

Let's make that concrete.

### Three ways to be open

**An abstract record.** Here's how I'd have modeled this before C# 15:

```csharp
public abstract record CheckResult;
public sealed record Nice(string Name) : CheckResult;
public sealed record Naughty(string Name) : CheckResult;
```

Now Santa shows up with some scope creep. (Santa is the master of scope creep.) Naughty is fine, but he needs something a little more severe than naughty. A new result called `CoalOnly`.

```csharp
public record CoalOnly(string Name) : CheckResult; // compiles
```

It inherits from `CheckResult`, and it compiles. Sealing `Nice` and `Naughty` didn't close `CheckResult`. Anyone can inherit from it.

But now I have to find every place in the code that handles these types and make sure it handles `CoalOnly`. Miss one, and this happens:

```csharp
result switch
{
    Nice => "🎁",
    Naughty => "🪨",
    _ => throw new UnreachableException(),
};
```

Everything compiles. Everything builds. Then an elf asks about someone who's severe enough to be coal only, we hit the `UnreachableException`, and we take down the server. On Christmas Eve, probably.

**An interface.** Same hole. Any type, in any assembly, can implement it.

```csharp
public interface ICheckResult { }
public record Nice(string Name) : ICheckResult;
public record Naughty(string Name) : ICheckResult;

public record CoalOnly(string Name) : ICheckResult; // compiles
```

**An enum.** Some of you are thinking: "Naughty or nice? Griff, that's an enum. I'd totally use an enum."

```csharp
public enum CheckResult { Nice, Naughty }

var result = (CheckResult)42; // compiles
```

Nice is 0. Naughty is 1. And I can go anywhere in the code and cast any number I want. `CheckResult` 42 doesn't correspond to nice _or_ naughty, and it compiles just fine. That's why the compiler still wants a default arm on an enum switch (warning CS8524), and we're back to the same `UnreachableException`.

## A union is a closed list

If you've done any TypeScript, you've used a union, even if you didn't know it.

A union is an OR list. A `CheckResult` is `Nice`, OR `Naughty`, OR `CoalOnly`. And nothing else. Ever.

Here's the same example with a C# 15 union:

```csharp
public union CheckResult(Nice, Naughty);

result switch
{
    Nice n => $"🎁 {n.Name} is NICE!",
    Naughty n => $"🪨 {n.Name} is NAUGHTY.",
};
```

No default arm. It compiles, because the compiler knows those are the only two cases.

Now Santa adds `CoalOnly` to the union, and I don't update the switch:

![The CheckResult union with CoalOnly added and the switch not updated. dotnet build fails with CS8509: the pattern 'CoalOnly' is not covered](/images/20261205-union-cs8509.png)

Build error. The compiler caught it.

> **Note:** CS8509 is a warning by default. I promoted it to an error in the project file, because a non-exhaustive switch is exactly the bug I'm trying to prevent:
>
> ```xml
> <WarningsAsErrors>$(WarningsAsErrors);CS8509</WarningsAsErrors>
> ```

This is great from a compiled-language standpoint. I control the type. It's nice, naughty, or coal only. And everywhere that type gets used, I have to handle every case. Runtime errors become compile-time errors.

The fix is one new arm:

```csharp
result switch
{
    Nice n => $"🎁 {n.Name} is NICE!",
    Naughty n => $"🪨 {n.Name} is NAUGHTY.",
    CoalOnly c => $"⚫ {c.Name} gets COAL ONLY.",
};
```

Build succeeded. (That's probably what Kevin's getting.)

The elf never sees the bug, because the bug never ships.

> **What about closed hierarchies?** C# 15 also added `closed` classes and records. Mark the base as `closed`, and the compiler only allows direct subclasses inside the same assembly, so it can check your switches too. I tried `public closed record CheckResult;` and got the same CS8509. If you own the whole hierarchy and want a shared base class, `closed` is a great fit. Reach for a union when the cases don't share a base, or when they're types you don't own. There's more on both in my [.NET Conf 2026 Day 1 recap](/dotnet-conf-2026-day-1-recap).

## Oh no, I'm showing you the list

Fine. Let's not tell Santa. He sees you when you're sleeping, he knows when you're awake, but maybe he's not watching this right now.

The list is really just a dictionary that maps a name to a `CheckResult`:

```csharp
public static readonly Dictionary<string, CheckResult> Entries = new(StringComparer.OrdinalIgnoreCase)
{
    ["Leo F."] = new Naughty("Leo F.", "Used tabs AND spaces in the same file"),
    ["Seth P."] = new Naughty("Seth P.", "Microwaved fish in the office kitchen"),
    ["Imani N."] = new Nice("Imani N.", "A plush North Pole server rack"),
    ["Kevin G."] = new NeedsSantaApproval("Kevin G.", "Shipped to prod on a Friday, but fixed it before dinner."),
    // ...146 more
};
```

Good old Seth is naughty, because he microwaved fish in the office kitchen. Seth. Buddy. Don't do that.

Every case is its own little record:

```csharp
public record Nice(string Name, string Gift);
public record Naughty(string Name, string Reason);
public record NeedsSantaApproval(string Name, string Note);
public record NotFound(string Name);
```

And it all comes together in one line:

```csharp
public union CheckResult(Nice, Naughty, NeedsSantaApproval, NotFound);
```

A check result is nice, naughty, needs Santa's approval, or the person's just not on the list at all. Four cases. The compiler knows all four. And the switch that turns them into text for the agent has no default arm.

The whole project is on GitHub at [1kevgriff/naughty-list-mcp](https://github.com/1kevgriff/naughty-list-mcp) if you want to go look for your name.

## So, what do you think about unions?

Are you still on the fence? Totally against them? Wondering why the .NET team spent their time on this? Or are you going to start using them in your projects?

I'm already finding places in my clients' code where unions are going to clean things up. Every "abstract base class plus a switch with a throw at the bottom" is a candidate.

I'd love to hear from you. Hit me up on X, Bluesky, or LinkedIn. And if you missed last year's C# Advent entry, check out my article on [C# 14 extension members](/csharp-14-extension-members).

Thanks for hanging out with me, and I'll see you on the other side of the holidays.
