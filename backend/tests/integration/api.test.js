/**
 * Uçtan uca API testi. Gerçek bir MongoDB (replica set) ister:
 *   MONGO_TEST_URI="mongodb://127.0.0.1:27017/portfolio_test?replicaSet=rs0" npm run test:integration
 * Güvenlik: yalnız yerel adres ve adı "_test" ile biten veritabanında çalışır, onu sıfırlar.
 */
import mongoose from "mongoose";

const uri = process.env.MONGO_TEST_URI ?? "";
const isSafe = /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/\w+_test(\?|$)/.test(uri);
const suite = isSafe ? describe : describe.skip;

suite("API (entegrasyon)", () => {
  let server;
  let base;
  let modules;
  let totpAt;
  const PASSWORD = "Local-Test-Pass-123";
  const jar = new Map();

  const call = async (method, path, body, { headers = {}, cookies = jar, ip = "203.0.113.7" } = {}) => {
    const response = await fetch(`${base}${path}`, {
      method,
      redirect: "manual",
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        "X-Forwarded-For": ip,
        cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join("; "),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [, key, value] = cookie.match(/^([^=]+)=([^;]*)/);
      if (value) cookies.set(key, value);
      else cookies.delete(key);
    }
    const text = await response.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {
      // düz metin yanıt
    }
    return { status: response.status, data, headers: response.headers };
  };
  const anonymous = () => ({ cookies: new Map() });

  beforeAll(async () => {
    Object.assign(process.env, {
      NODE_ENV: "test", JWT_SECRET: "test-secret-a".repeat(4), JWT_REFRESH_SECRET: "test-secret-b".repeat(4),
      CLOUDINARY_CLOUD_NAME: "test", CLOUDINARY_API_KEY: "test", CLOUDINARY_API_SECRET: "test",
      FRONTEND_URL: "http://localhost:5173", BREVO_API_KEY: "", SENTRY_DSN: "", UPSTASH_REDIS_REST_URL: "",
    });
    await mongoose.connect(uri);
    await mongoose.connection.dropDatabase();
    const { createHttpApp } = await import("../../src/app/http/app.js");
    const { getModules } = await import("../../src/app/http/routes.js");
    const { UserModel } = await import("../../src/modules/auth/infrastructure/persistence/mongoose/UserModel.js");
    const { PasswordHasher } = await import("../../src/modules/auth/infrastructure/security/PasswordHasher.js");
    ({ totpAt } = await import("../../src/modules/auth/infrastructure/security/TotpService.js"));
    const app = createHttpApp();
    app.set("trust proxy", 1);
    modules = getModules();
    await UserModel.create({ username: "testadmin", email: "admin@example.test", password: await new PasswordHasher().hash(PASSWORD), role: "admin", isActive: true });
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}/api`;
  }, 60_000);

  afterAll(async () => {
    server?.close();
    server?.closeAllConnections();
    await mongoose.disconnect();
  });

  it("sağlık uçları ve v1 takma adı çalışır, istek kimliği döner", async () => {
    for (const path of ["/health", "/health/live", "/health/ready", "/v1/health"]) {
      const result = await call("GET", path);
      expect([path, result.status]).toEqual([path, 200]);
      expect(result.headers.get("x-request-id")).toBeTruthy();
    }
  });

  it("oturumsuz hiçbir yönetim ucu açılmaz", async () => {
    const { buildOpenApi } = await import("../../src/modules/ops/services/openapi.service.js");
    const spec = buildOpenApi([{ prefix: "/ops", router: modules.ops.router }, { prefix: "/analytics", router: modules.analytics.router }, { prefix: "/blog", router: modules.blog.router }, { prefix: "/projects", router: modules.project.router }, { prefix: "/resources", router: modules.resource.router }, { prefix: "/auth", router: modules.auth.router }, { prefix: "/about", router: modules.about.router }, { prefix: "/comments", router: modules.comment.router }]);
    const failures = [];
    for (const [path, methods] of Object.entries(spec.paths)) {
      const expectsAdmin = /admin/.test(path) || (path.startsWith("/ops/") && path !== "/ops/uptime-ping");
      for (const [method, operation] of Object.entries(methods)) {
        if (!operation.security && !expectsAdmin) continue;
        const url = path.replace(/\{\w+\}/g, "65a000000000000000000000");
        const { status } = await call(method.toUpperCase(), url, method === "get" ? undefined : {}, { ...anonymous(), ip: "203.0.113.50" });
        if (status !== 401) failures.push(`${method} ${path} → ${status}`);
      }
    }
    expect(failures).toEqual([]);
  }, 60_000);

  it("yanlış şifre 401, herkese açık kayıt kapalı", async () => {
    expect((await call("POST", "/auth/login", { identity: "testadmin", password: "wrong-password" }, anonymous())).status).toBe(401);
    expect((await call("POST", "/auth/register", { username: "intruder", email: "x@example.test", password: "Long-Enough-Pass-1" }, anonymous())).status).toBe(403);
  });

  it("giriş çerezleri HttpOnly", async () => {
    const result = await call("POST", "/auth/login", { identity: "testadmin", password: PASSWORD });
    expect(result.status).toBe(200);
    expect(result.headers.getSetCookie().every((cookie) => /HttpOnly/i.test(cookie))).toBe(true);
    expect((await call("GET", "/auth/me")).status).toBe(200);
  });

  it("tüm okuma uçları yönetici için 5xx vermez", async () => {
    const paths = ["notifications", "audit", "health-score", "security", "diagnostics", "database", "integrations", "client-errors", "uptime", "build-metrics", "settings", "preferences", "api-keys", "jobs", "trash", "redirects", "taxonomy/tags", "taxonomy/category", "search?q=ab", "messages", "newsletter", "backup", "openapi.json"].map((path) => `/ops/${path}`);
    paths.push("/analytics/admin/overview", "/analytics/admin/insights", "/analytics/admin/system", "/analytics/admin/cron", "/analytics/admin/optimization", "/analytics/admin/logs", "/auth/security-status", "/auth/sessions", "/blog/admin/stats", "/projects/admin/stats", "/resources/admin/stats", "/resources/admin/list", "/about/admin/content", "/admin/dashboard", "/blog/admin/export/csv", "/projects/admin/export/csv", "/resources/admin/export/csv", "/blog?scope=admin", "/projects?scope=admin", "/about", "/resources", "/site/flags", "/site/sitemap.xml", "/site/rss.xml", "/site/llms.txt");
    const results = await Promise.all(paths.map(async (path) => [path, (await call("GET", path)).status]));
    expect(results.filter(([, status]) => status !== 200)).toEqual([]);
  }, 30_000);

  const draft = { title: "Deneme yazısı", content: "Bu yeterince uzun bir **deneme** içeriğidir.", category: "Teknoloji", tags: ["React.js", "Node"], status: "draft" };
  let blog;

  it("taslak: herkese kapalı, imzalı önizlemeyle açık", async () => {
    const created = await call("POST", "/blog", draft);
    expect([created.status, created.data?.message]).toEqual([201, created.data?.message]);
    blog = created.data.data ?? created.data.blog ?? created.data;
    blog.id ??= blog._id;
    expect((await call("GET", `/blog/${blog.slug}`, undefined, anonymous())).status).toBe(404);
    const { data } = await call("POST", "/ops/preview-token", { type: "blog", id: blog.id });
    const preview = await call("GET", `/site/preview/${data.token}`, undefined, anonymous());
    expect(preview.data.item.content).toContain("<strong>deneme</strong>");
    expect((await call("GET", `/site/preview/${data.token}x`, undefined, anonymous())).status).toBe(404);
  });

  it("If-Match: eski sürüm 409, güncel sürüm 200; slug değişince yönlendirme oluşur", async () => {
    const stale = await call("PUT", `/blog/${blog.id}`, { title: "Yeni başlık" }, { headers: { "If-Match": '"2020-01-01T00:00:00.000Z"' } });
    expect([stale.status, stale.data.code]).toEqual([409, "EDIT_CONFLICT"]);
    const fresh = await call("PUT", `/blog/${blog.id}`, { title: "Yeni başlık", slug: "yeni-slug", status: "published" }, { headers: { "If-Match": `"${blog.updatedAt}"` } });
    expect([fresh.status, fresh.data.message]).toEqual([200, fresh.data.message]);
    const redirect = await call("GET", `/site/redirect?path=/blog/${blog.slug}`, undefined, anonymous());
    expect(redirect.data.to).toBe("/blog/yeni-slug");
    expect((await call("GET", "/site/sitemap.xml")).data).toContain("/blog/yeni-slug");
  });

  it("herkese açık yanıtlar e-posta/rol sızdırmaz", async () => {
    const { data } = await call("GET", "/blog/yeni-slug", undefined, anonymous());
    expect(JSON.stringify(data)).not.toMatch(/admin@example\.test|"role"/);
  });

  it("zamanı gelen yazı tek seferde yayınlanır", async () => {
    await call("POST", "/blog", { ...draft, title: "Planlı yazı", status: "scheduled", scheduledFor: new Date(Date.now() + 60_000).toISOString() });
    const { publishDueBlogs } = await import("../../src/modules/ops/services/content.service.js");
    const now = new Date(Date.now() + 120_000);
    const runs = await Promise.all([publishDueBlogs({ now }), publishDueBlogs({ now })]);
    expect(runs.flat()).toHaveLength(1);
  });

  it("etiket birleştirme tekrar üretmez", async () => {
    await call("POST", "/blog", { ...draft, title: "Etiketli", tags: ["React", "React.js"] });
    const result = await call("POST", "/ops/taxonomy/tags", { from: ["React.js"], to: "React" });
    expect(result.status).toBe(200);
    const { data } = await call("GET", "/ops/taxonomy/tags");
    expect(data.items.find((item) => item.name === "React").total).toBe(3);
    expect(data.duplicates).toEqual([]);
  });

  it("silme → çöp → geri yükleme; kalıcı silme sudo ister", async () => {
    expect((await call("DELETE", `/blog/${blog.id}`)).status).toBeLessThan(300);
    expect((await call("GET", "/blog/yeni-slug", undefined, anonymous())).status).toBe(404);
    const denied = await call("DELETE", `/ops/trash/blog/${blog.id}`);
    expect([denied.status, denied.data.code]).toEqual([403, "SUDO_REQUIRED"]);
    expect((await call("POST", `/ops/trash/blog/${blog.id}/restore`)).status).toBe(200);
    expect((await call("GET", "/blog/yeni-slug", undefined, anonymous())).status).toBe(200);
  });

  it("Idempotency-Key ikinci isteği tekrar çalıştırmaz", async () => {
    const options = { headers: { "Idempotency-Key": "test-key-12345" } };
    const first = await call("POST", "/blog", { ...draft, title: "Tek kez" }, options);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const second = await call("POST", "/blog", { ...draft, title: "Tek kez" }, options);
    expect([first.status, second.status, second.headers.get("idempotency-replayed")]).toEqual([201, 201, "true"]);
    expect(await mongoose.connection.db.collection("blogs").countDocuments({ title: "Tek kez" })).toBe(1);
  });

  it("yorum: herkese açık listede e-posta/IP yok, admin yanıtı rozetli", async () => {
    const comment = { resourceType: "Blog", resourceId: blog.id, content: "Çok faydalı bir yazı olmuş.", author: { name: "Ziyaretçi", email: "visitor@example.test" } };
    const created = await call("POST", "/comments", comment, anonymous());
    expect([created.status, created.data?.message]).toEqual([201, created.data?.message]);
    const stored = await mongoose.connection.db.collection("comments").findOne({});
    await mongoose.connection.db.collection("comments").updateOne({ _id: stored._id }, { $set: { status: "approved", isApproved: true } });
    expect((await call("POST", `/comments/${stored._id}/reply`, { content: "Teşekkür ederim!", notify: false })).status).toBe(201);
    const list = await call("GET", `/comments/public?resourceType=Blog&resourceId=${blog.id}`, undefined, anonymous());
    expect(list.status).toBe(200);
    const text = JSON.stringify(list.data);
    expect(text).toContain("Teşekkür ederim!");
    expect(text).toContain('"isAdmin":true');
    expect(text).not.toMatch(/visitor@example|203\.0\.113/);
  });

  it("iletişim formu gelen kutusuna düşer, honeypot sessizce yutar", async () => {
    const message = { name: "Ayşe", email: "ayse@example.test", subject: "Selam", message: "Merhaba, bir proje için yazıyorum." };
    expect((await call("POST", "/site/contact", message, anonymous())).status).toBe(201);
    expect((await call("POST", "/site/contact", { ...message, company: "bot" }, anonymous())).status).toBe(201);
    expect((await call("GET", "/ops/messages")).data.total).toBe(1);
  });

  it("açık yönlendirme ve SSRF reddedilir", async () => {
    expect((await call("POST", "/ops/redirects", { from: "/a", to: "//evil.example" })).status).toBe(400);
    for (const url of ["http://169.254.169.254/latest/meta-data", "http://localhost:27099", "http://[::1]/", "file:///etc/passwd"]) {
      const { status } = await call("POST", "/resources/admin/fetch-metadata", { url });
      expect([url, status]).toEqual([url, 400]);
    }
  });

  it("proje sıralaması kalıcıdır", async () => {
    const { ProjectModel } = await import("../../src/modules/project/infrastructure/persistence/mongoose/ProjectModel.js");
    const docs = [];
    for (const title of ["Birinci", "İkinci"]) docs.push(await ProjectModel.create({ title, metadata: { title, status: "published" }, description: "Test projesi açıklaması", shortDescription: "Test" }));
    expect((await call("POST", "/ops/order/projects", { ids: [String(docs[1]._id), String(docs[0]._id)] })).status).toBe(200);
    expect((await ProjectModel.findById(docs[1]._id).lean()).sortOrder).toBe(1);
  });

  it("ayar kapatılınca hemen uygulanır", async () => {
    expect((await call("PUT", "/ops/settings/contactEnabled", { value: false })).status).toBe(200);
    expect((await call("POST", "/site/contact", { name: "Ali", email: "ali@example.test", message: "Kapalıyken gönderilen mesaj" }, anonymous())).status).toBe(503);
    await call("PUT", "/ops/settings/contactEnabled", { value: null });
  });

  it("API anahtarı yalnız kendi kapsamında çalışır", async () => {
    expect((await call("POST", "/auth/sudo", { password: PASSWORD })).status).toBe(200);
    const { data: catalog } = await call("GET", "/ops/api-keys");
    const created = await call("POST", "/ops/api-keys", { name: "ci", scopes: [catalog.scopes[0].id] });
    expect(created.status).toBe(201);
    const secret = created.data.key ?? created.data.secret ?? created.data.token;
    const denied = await call("DELETE", `/blog/${blog.id}`, undefined, { ...anonymous(), headers: { "X-Api-Key": secret } });
    expect(denied.status).toBe(403);
    expect(JSON.stringify((await call("GET", "/ops/api-keys")).data)).not.toContain(secret);
  });

  it("yedek alınır ve geri yüklenebilir", async () => {
    const { buildBackupZip, restoreFromZip } = await import("../../src/modules/ops/services/backup.service.js");
    const { buffer } = await buildBackupZip();
    const blogs = mongoose.connection.db.collection("blogs");
    const before = await blogs.find().sort({ _id: 1 }).toArray();
    await blogs.deleteMany({});
    expect((await restoreFromZip(buffer, { dryRun: true })).collections.blogs).toBe(before.length);
    expect(await blogs.countDocuments()).toBe(0);
    await restoreFromZip(buffer, { dryRun: false });
    expect(await blogs.find().sort({ _id: 1 }).toArray()).toEqual(before);
  });

  it("zamanlanmış görevlerin hepsi deneme modunda ve gerçekten çalışır", async () => {
    const scheduler = modules.analytics.services.analyticsScheduler;
    for (const job of ["daily-rollup", "retention-cleanup", "weekly-digest", "scheduled-publish", "trash-purge", "cloud-backup"]) {
      expect((await scheduler.runJob(job, "manual", { dryRun: true })).summary).toBeTruthy();
      expect((await scheduler.runJob(job, "manual")).summary).toBeTruthy();
    }
  }, 30_000);

  it("2FA: doğru kod girer, aynı yedek kod ikinci kez girmez", async () => {
    const setup = await call("POST", "/auth/2fa/setup", {});
    const secret = setup.data.secret ?? setup.data.data?.secret;
    const enabled = await call("POST", "/auth/2fa/enable", { code: totpAt(secret, Date.now()) });
    expect(enabled.status).toBe(200);
    const codes = enabled.data.recoveryCodes ?? enabled.data.data?.recoveryCodes;
    const login = async (code) => {
      const context = { ...anonymous(), ip: "203.0.113.99" };
      const first = await call("POST", "/auth/login", { identity: "testadmin", password: PASSWORD }, context);
      return call("POST", "/auth/login/2fa", { preToken: first.data.preToken, code }, context);
    };
    expect((await login(codes[0])).status).toBe(200);
    expect((await login(codes[0])).status).toBe(401);
    expect((await login(totpAt(secret, Date.now() + 30_000))).status).toBe(200);
  });

  it("çıkıştan sonra oturum geçersizdir", async () => {
    const before = new Map(jar);
    expect((await call("POST", "/auth/logout", {})).status).toBeLessThan(300);
    expect((await call("GET", "/auth/me", undefined, { cookies: before })).status).toBe(401);
  });
});
