import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api");
  app.enableCors({ origin: process.env.WEB_URL ?? "http://localhost:3000", credentials: true });

  const port = process.env.PORT ?? {{ inputs.port }};
  await app.listen(port);
  console.log(`{{ inputs.name }} running on http://localhost:${port}/api`);
}

void bootstrap();
