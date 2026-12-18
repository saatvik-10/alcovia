const projectRoot = `${import.meta.dir}/..`;

function check(command: string[]) {
  console.log(`\n$ ${command.join(" ")}`);
  const result = Bun.spawnSync(command, {
    cwd: projectRoot,
    stdout: "inherit",
    stderr: "inherit",
  });
  if (result.exitCode !== 0) process.exit(result.exitCode || 1);
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  check(["bun", "run", "typecheck"]);
  check(["bun", "test"]);
  check(["bun", "run", "build"]);

  const port = 20_000 + Math.floor(Math.random() * 20_000);
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = Bun.spawn([process.execPath, "server.ts"], {
    cwd: projectRoot,
    env: { PORT: String(port) },
    stdout: "inherit",
    stderr: "inherit",
  });

  try {
    let ready = false;
    for (let attempt = 0; attempt < 50; attempt++) {
      try {
        const response = await fetch(`${baseUrl}/tools`);
        if (response.ok) {
          ready = true;
          break;
        }
      } catch {
        await Bun.sleep(100);
      }
    }
    assert(ready, "Server did not become ready within 5 seconds.");

    const catalogResponse = await fetch(`${baseUrl}/tools`);
    const catalog = (await catalogResponse.json()) as {
      tools?: { name: string }[];
    };
    assert(catalogResponse.status === 200, "GET /tools should return 200.");
    assert(catalog.tools?.length === 8, "Expected all 8 tools in the catalog.");

    const resetResponse = await fetch(`${baseUrl}/reset`, { method: "POST" });
    assert(resetResponse.status === 200, "POST /reset should return 200.");

    const samples = (await Bun.file(
      `${projectRoot}/data/sample_calls.json`,
    ).json()) as {
      tool: string;
      request: unknown;
    }[];
    for (const sample of samples) {
      const response = await fetch(`${baseUrl}/tools/${sample.tool}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(sample.request),
      });
      const result = (await response.json()) as { ok?: boolean };
      assert(
        response.status === 200 && result.ok === true,
        `Sample call ${sample.tool} failed with HTTP ${response.status}.`,
      );
    }

    const invalidResponse = await fetch(`${baseUrl}/tools/unknown_tool`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caller_id: "ST001", role: "teen", args: {} }),
    });
    assert(
      invalidResponse.status === 404,
      "Unknown tools should return HTTP 404.",
    );

    const homeResponse = await fetch(baseUrl);
    assert(homeResponse.status === 200, "GET / should serve the playground.");

    const finalReset = await fetch(`${baseUrl}/reset`, { method: "POST" });
    assert(finalReset.status === 200, "Final POST /reset should return 200.");
    console.log(
      `\nPASS: HTTP smoke checks and ${samples.length} supplied sample calls.`,
    );
  } finally {
    try {
      await fetch(`${baseUrl}/reset`, { method: "POST" });
    } catch {
      // The server may have failed before it could accept requests.
    }
    server.kill();
    await server.exited;
  }
}

main().catch((error) => {
  console.error("\nPre-submission checks failed:", error);
  process.exitCode = 1;
});
