import { createApp } from "./app";
async function start() {
  const app = await createApp();
  await app.listen(3000, "127.0.0.1");
}
void start();
