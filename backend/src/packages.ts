import {
  BadRequestException,
  Controller,
  Get,
  Injectable,
  Query,
  ServiceUnavailableException,
} from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { Registry, packageName } from "./registry";

@Injectable()
export class PackagesService {
  constructor(
    private db: PrismaClient,
    private registry: Registry,
  ) {}
  async details(name: string) {
    const cached = await this.db.package.findUnique({ where: { name } });
    const readCached = async (stale: boolean) => {
      const version = cached?.latest
        ? await this.db.packageVersion.findUnique({
            where: { name_version: { name, version: cached.latest } },
          })
        : null;
      return { ...cached, version, stale };
    };
    if (cached && Date.now() - cached.fetchedAt.getTime() < 15 * 60_000)
      return readCached(false);
    let data;
    try {
      data = await this.registry.details(name);
    } catch (error) {
      if (cached && error instanceof ServiceUnavailableException)
        return readCached(true);
      throw error;
    }
    const { info, version } = data;
    await this.db.$transaction(async (tx) => {
      await tx.package.upsert({ where: { name }, create: info, update: info });
      if (version)
        await tx.packageVersion.upsert({
          where: { name_version: { name, version: version.version } },
          create: version,
          update: version,
        });
    });
    return { ...info, version, stale: false };
  }
}
const searchParams = z.object({
  q: z.string().trim().min(1).max(214),
  page: z
    .string()
    .regex(/^[1-9]\d{0,3}$/)
    .transform(Number)
    .pipe(z.number().max(1000))
    .optional(),
});
@Controller("api/packages")
export class PackagesController {
  constructor(
    private packages: PackagesService,
    private registry: Registry,
  ) {}
  @Get()
  search(@Query() query: unknown) {
    const params = searchParams.safeParse(query);
    if (!params.success) throw new BadRequestException();
    return this.registry.search(params.data.q, params.data.page ?? 1);
  }
  @Get("details")
  details(@Query("name") name: unknown) {
    const result = packageName.safeParse(name);
    if (!result.success) throw new BadRequestException();
    return this.packages.details(result.data);
  }
}
