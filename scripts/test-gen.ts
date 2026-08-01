async function test() {
  async function* gen() {
    yield { token: "hello" };
    return { reply: "world" };
  }

  for await (const chunk of gen()) {
    console.log("Chunk:", chunk);
  }
}
test();
