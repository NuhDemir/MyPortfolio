import { axiosClient, toApiError } from "@core";

const run = async (request, fallback = "İşlem tamamlanamadı.") => {
  try {
    return (await request()).data;
  } catch (error) {
    throw toApiError(error, fallback);
  }
};

export const opsGet = (path, params) => run(() => axiosClient.get(path.startsWith("/") ? path : `/ops/${path}`, { params }), "Veri alınamadı.");
export const opsPost = (path, body = {}) => run(() => axiosClient.post(`/ops/${path}`, body));
export const opsPut = (path, body) => run(() => axiosClient.put(`/ops/${path}`, body));
export const opsPatch = (path, body) => run(() => axiosClient.patch(`/ops/${path}`, body));
export const opsDelete = (path, body) => run(() => axiosClient.delete(`/ops/${path}`, { data: body }));

/** Sunucunun ürettiği dosyayı indirir (sudo gerekiyorsa pencere açılır). */
export const opsDownload = async (path, params) => {
  let response;
  try {
    response = await axiosClient.get(`/ops/${path}`, { params, responseType: "blob" });
  } catch (error) {
    throw toApiError(error, "Dosya indirilemedi.");
  }
  const name = response.headers["content-disposition"]?.match(/filename="?([^";]+)/)?.[1] ?? "indirme";
  saveBlob(response.data, name);
};

export const saveBlob = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

/** Kuyruktaki iş bitene kadar bekler. */
export const waitForJob = async (id, onProgress) => {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const job = await opsGet(`jobs/${id}`);
    onProgress?.(job);
    if (job.status === "done") return job.result;
    if (job.status === "failed") throw new Error(job.error || "İş başarısız oldu.");
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error("İş beklenenden uzun sürdü; Sistem sayfasından izleyebilirsiniz.");
};
