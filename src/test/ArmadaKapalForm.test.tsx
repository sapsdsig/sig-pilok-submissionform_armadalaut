import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "../App";
import type { ArmadaKapalSubmission } from "../domain/armadaKapal";
import type {
  ArmadaKapalSubmissionRepository,
  DistributorRepository,
  Repositories,
} from "../repositories/contracts";
import {
  MockArmadaKapalSubmissionRepository,
  MockDistributorRepository,
} from "../repositories/mockRepositories";

function makeRepositories(): Repositories {
  return {
    distributors: new MockDistributorRepository(),
    submissions: new MockArmadaKapalSubmissionRepository(),
  };
}

async function setup(repositories = makeRepositories()) {
  const user = userEvent.setup({ applyAccept: false });
  render(<App repositories={repositories} />);
  const combobox = await screen.findByRole("combobox", { name: /nama distributor/i });
  return { user, combobox, repositories };
}

async function selectDistributor(
  user: ReturnType<typeof userEvent.setup>,
  combobox: HTMLElement,
  name = "ABADI PUTERA WIRAJAYA, PT",
) {
  await user.click(combobox);
  await user.type(combobox, name.slice(0, 8));
  await user.click(await screen.findByRole("option", { name }));
  await screen.findByText(name === "ADE LESTARI SEJATI, PT" ? "Data tersimpan ditemukan" : "Data baru");
}

async function completeValidNewForm(
  user: ReturnType<typeof userEvent.setup>,
  combobox: HTMLElement,
) {
  await selectDistributor(user, combobox);
  await user.click(screen.getByRole("radio", { name: "Ya" }));
  await user.type(screen.getByLabelText(/nama kapal/i), "KM Bahari Jaya");
  await user.click(screen.getByRole("combobox", { name: /wilayah kapal/i }));
  await user.click(await screen.findByRole("option", { name: "JAWA TIMUR" }));
  await user.upload(
    screen.getByLabelText(/upload dokumen/i),
    new File(["pdf-content"], "kapal-1.pdf", { type: "application/pdf" }),
  );
}

describe("PILOK Armada Kapal", () => {
  it("menampilkan header operasional dengan branding SIG dan PILOK", async () => {
    await setup();
    const header = screen.getByRole("banner");
    expect(within(header).getByAltText("Logo SIG")).toBeVisible();
    expect(within(header).getByAltText("Logo PILOK")).toBeVisible();
    expect(within(header).getByText("Form Operasional")).toBeVisible();
    expect(within(header).getByRole("heading", { name: "PILOK - Armada Kapal" })).toBeVisible();
    expect(within(header).getByText("Pendataan dokumen kepemilikan armada kapal distributor.")).toBeVisible();
  });

  it("mencari master distributor tanpa membedakan kapital", async () => {
    const { user, combobox } = await setup();
    await user.click(combobox);
    await user.type(combobox, "bahari nusantara");
    expect(screen.getByRole("option", { name: "ANUGERAH BAHARI NUSANTARA, PT" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "ABADI PUTERA WIRAJAYA, PT" })).not.toBeInTheDocument();
  });

  it("mempertahankan value lama ketika dropdown ditutup tanpa pilihan baru", async () => {
    const { user, combobox } = await setup();
    await selectDistributor(user, combobox);
    await user.click(combobox);
    await user.type(combobox, "tidak ada");
    await user.keyboard("{Escape}");
    expect(combobox).toHaveValue("ABADI PUTERA WIRAJAYA, PT");
  });

  it("menyediakan pilihan Ya dan Tidak yang mutual exclusive", async () => {
    const { user } = await setup();
    const yes = screen.getByRole("radio", { name: "Ya" });
    const no = screen.getByRole("radio", { name: "Tidak" });
    expect(yes).toBeInTheDocument();
    expect(no).toBeInTheDocument();
    await user.click(yes);
    expect(yes).toBeChecked();
    expect(no).not.toBeChecked();
    await user.click(no);
    expect(no).toBeChecked();
    expect(yes).not.toBeChecked();
  });

  it("menyembunyikan dokumen sebelum konfirmasi Ya", async () => {
    await setup();
    expect(screen.queryByText(/dokumen bukti kepemilikan kapal/i)).not.toBeInTheDocument();
  });

  it("menyembunyikan dan mereset dokumen ketika pilihan berubah ke Tidak", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    await user.upload(
      screen.getByLabelText(/upload dokumen/i),
      new File(["pdf"], "sementara.pdf", { type: "application/pdf" }),
    );
    expect(screen.getByText("sementara.pdf")).toBeVisible();
    await user.click(screen.getByRole("radio", { name: "Tidak" }));
    expect(screen.queryByText(/dokumen bukti kepemilikan kapal/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    expect(screen.queryByText("sementara.pdf")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Kapal 1" })).toBeVisible();
  });

  it("menampilkan satu slot dokumen setelah konfirmasi Ya", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    expect(screen.getByRole("heading", { name: /dokumen bukti kepemilikan kapal/i })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Kapal 1" })).toBeVisible();
  });

  it("menolak submit tanpa distributor dan memfokuskan field pertama", async () => {
    const { user, combobox } = await setup();
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    expect(await screen.findByText("Nama Distributor wajib dipilih.")).toBeVisible();
    await waitFor(() => expect(combobox).toHaveFocus());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("menolak submit jika konfirmasi kepemilikan belum dipilih", async () => {
    const { user, combobox } = await setup();
    await selectDistributor(user, combobox);
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    expect(await screen.findByText("Konfirmasi kepemilikan armada kapal wajib dipilih.")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("menolak submit jika Ya tetapi dokumen masih kosong", async () => {
    const { user, combobox } = await setup();
    await selectDistributor(user, combobox);
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    expect((await screen.findAllByText("Dokumen bukti kepemilikan kapal wajib dilampirkan."))[0]).toBeVisible();
  });

  it("menolak tipe file yang tidak diizinkan", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    await user.upload(
      screen.getByLabelText(/upload dokumen/i),
      new File(["text"], "catatan.txt", { type: "text/plain" }),
    );
    expect(await screen.findByText("Format file harus PDF, JPG, JPEG, atau PNG.")).toBeVisible();
  });

  it("menolak file yang lebih besar dari 5 MB", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "besar.pdf", {
      type: "application/pdf",
    });
    await user.upload(screen.getByLabelText(/upload dokumen/i), oversized);
    expect(await screen.findByText("Ukuran file maksimal 5 MB.")).toBeVisible();
  });

  it("menambah dokumen kapal dan memberi nomor berurutan", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    await user.click(screen.getByRole("button", { name: /tambah dokumen kapal/i }));
    expect(screen.getByRole("heading", { name: "Kapal 2" })).toBeVisible();
  });

  it("menghapus dan mengindeks ulang dokumen kapal", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    await user.click(screen.getByRole("button", { name: /tambah dokumen kapal/i }));
    await user.click(screen.getByRole("button", { name: "Hapus Kapal 1" }));
    expect(screen.getByRole("heading", { name: "Kapal 1" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Kapal 2" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /hapus kapal/i })).not.toBeInTheDocument();
  });

  it("membatasi jumlah dokumen kapal sampai 10", async () => {
    const { user } = await setup();
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    const addButton = screen.getByRole("button", { name: /tambah dokumen kapal/i });
    for (let index = 1; index < 10; index += 1) await user.click(addButton);
    expect(screen.getByRole("heading", { name: "Kapal 10" })).toBeVisible();
    expect(addButton).toBeDisabled();
    expect(screen.getByText("Maksimal 10 dokumen kapal telah ditambahkan.")).toBeVisible();
  });

  it("membuka konfirmasi untuk submission valid", async () => {
    const { user, combobox } = await setup();
    await completeValidNewForm(user, combobox);
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    const dialog = await screen.findByRole("dialog", { name: "Konfirmasi Penyimpanan" });
    expect(within(dialog).getByText("ABADI PUTERA WIRAJAYA, PT")).toBeVisible();
    expect(within(dialog).getByText("Memiliki Armada Kapal")).toBeVisible();
    expect(within(dialog).getByText("Ya")).toBeVisible();
    expect(within(dialog).getByText("1 dokumen")).toBeVisible();
  });

  it("membuat submission Tidak tanpa dokumen dan tanpa jumlah dokumen di konfirmasi", async () => {
    const { user, combobox, repositories } = await setup();
    const create = vi.spyOn(repositories.submissions, "create");
    await selectDistributor(user, combobox);
    await user.click(screen.getByRole("radio", { name: "Tidak" }));
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    const dialog = await screen.findByRole("dialog", { name: "Konfirmasi Penyimpanan" });
    expect(within(dialog).getByText("Tidak")).toBeVisible();
    expect(within(dialog).queryByText("Jumlah Dokumen Kapal")).not.toBeInTheDocument();
    expect(within(dialog).queryByText("0 dokumen")).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Ya, Simpan" }));
    expect(await screen.findByRole("heading", { name: "Data berhasil disimpan" })).toBeVisible();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ memilikiArmadaKapal: false, dokumenKapal: [] }),
      expect.any(Object),
    );
  });

  it("membatalkan konfirmasi tanpa menyimpan", async () => {
    const { user, combobox, repositories } = await setup();
    const create = vi.spyOn(repositories.submissions, "create");
    await completeValidNewForm(user, combobox);
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    await user.click(await screen.findByRole("button", { name: "Batal" }));
    expect(create).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("menyimpan create ke repository dan menampilkan success state", async () => {
    const { user, combobox, repositories } = await setup();
    const create = vi.spyOn(repositories.submissions, "create");
    await completeValidNewForm(user, combobox);
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    await user.click(await screen.findByRole("button", { name: "Ya, Simpan" }));
    expect(await screen.findByRole("heading", { name: "Data berhasil disimpan" })).toBeVisible();
    expect(create).toHaveBeenCalledOnce();
  });

  it("mereset form secara aman dari success state", async () => {
    const { user, combobox } = await setup();
    await completeValidNewForm(user, combobox);
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    await user.click(await screen.findByRole("button", { name: "Ya, Simpan" }));
    await user.click(await screen.findByRole("button", { name: "Kembali ke Form" }));
    expect(await screen.findByRole("combobox", { name: /nama distributor/i })).toHaveValue("");
    expect(screen.getByRole("radio", { name: "Ya" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Tidak" })).not.toBeChecked();
  });

  it("menampilkan existing document sebagai dokumen tersimpan tanpa action lihat file", async () => {
    const { user, combobox } = await setup();
    await selectDistributor(user, combobox, "ADE LESTARI SEJATI, PT");
    expect(screen.getByRole("radio", { name: "Ya" })).toBeChecked();
    expect(screen.getByText("✓ Dokumen sudah tersimpan")).toBeVisible();
    expect(screen.getByText("bukti-kepemilikan-kapal-ade.pdf")).toBeVisible();
    expect(screen.queryByRole("link", { name: /lihat file/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Ganti Dokumen")).toBeInTheDocument();
  });

  it("memuat existing Tidak dan dapat menyimpan ulang tanpa dokumen", async () => {
    const submissions = new MockArmadaKapalSubmissionRepository([{
      namaDistributor: "ADE LESTARI SEJATI, PT",
      memilikiArmadaKapal: false,
      dokumenKapal: [],
      createdAt: "2026-01-15T03:30:00.000Z",
      updatedAt: "2026-01-15T03:30:00.000Z",
    }]);
    const update = vi.spyOn(submissions, "update");
    const { user, combobox } = await setup({
      distributors: new MockDistributorRepository(),
      submissions,
    });
    await selectDistributor(user, combobox, "ADE LESTARI SEJATI, PT");
    expect(screen.getByRole("radio", { name: "Tidak" })).toBeChecked();
    expect(screen.queryByText(/dokumen bukti kepemilikan kapal/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    await user.click(await screen.findByRole("button", { name: "Ya, Simpan" }));
    expect(await screen.findByRole("heading", { name: "Data berhasil disimpan" })).toBeVisible();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ memilikiArmadaKapal: false, dokumenKapal: [] }),
      expect.any(Object),
    );
  });

  it("mewajibkan dokumen ketika existing Tidak diubah menjadi Ya", async () => {
    const submissions = new MockArmadaKapalSubmissionRepository([{
      namaDistributor: "ADE LESTARI SEJATI, PT",
      memilikiArmadaKapal: false,
      dokumenKapal: [],
    }]);
    const { user, combobox } = await setup({
      distributors: new MockDistributorRepository(),
      submissions,
    });
    await selectDistributor(user, combobox, "ADE LESTARI SEJATI, PT");
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    expect((await screen.findAllByText("Dokumen bukti kepemilikan kapal wajib dilampirkan."))[0]).toBeVisible();
  });

  it("mengirim zero documents ketika existing Ya diubah menjadi Tidak", async () => {
    const { user, combobox, repositories } = await setup();
    const update = vi.spyOn(repositories.submissions, "update");
    await selectDistributor(user, combobox, "ADE LESTARI SEJATI, PT");
    await user.click(screen.getByRole("radio", { name: "Tidak" }));
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    await user.click(await screen.findByRole("button", { name: "Ya, Simpan" }));
    expect(await screen.findByRole("heading", { name: "Data berhasil disimpan" })).toBeVisible();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ memilikiArmadaKapal: false, dokumenKapal: [] }),
      expect.any(Object),
    );
  });

  it("mengganti dokumen existing dengan file baru", async () => {
    const { user, combobox } = await setup();
    await selectDistributor(user, combobox, "ADE LESTARI SEJATI, PT");
    await user.upload(
      screen.getByLabelText("Ganti Dokumen"),
      new File(["replacement"], "pengganti.png", { type: "image/png" }),
    );
    expect(screen.getByText("pengganti.png")).toBeVisible();
    expect(screen.getByText("Siap disimpan")).toBeVisible();
  });

  it("tidak merender Drive URL atau filename existing sebagai link", async () => {
    const { user, combobox } = await setup();
    await selectDistributor(user, combobox, "ADE LESTARI SEJATI, PT");
    const filename = screen.getByText("bukti-kepemilikan-kapal-ade.pdf");
    expect(filename.closest("a")).toBeNull();
    expect(document.querySelector('a[href*="drive.google.com"]')).toBeNull();
  });

  it("menghapus existing document ketika dokumen lain membuat final state tetap valid", async () => {
    const submissions = new MockArmadaKapalSubmissionRepository([{
      namaDistributor: "ADE LESTARI SEJATI, PT",
      memilikiArmadaKapal: true,
      dokumenKapal: [
        { id: "existing-one", source: "existing", namaKapal: "KM Satu", wilayahKapal: ["ACEH"], fileId: "existing-one", fileName: "one.pdf" },
        { id: "existing-two", source: "existing", namaKapal: "KM Dua", wilayahKapal: ["SUMATERA UTARA"], fileId: "existing-two", fileName: "two.pdf" },
      ],
    }]);
    const update = vi.spyOn(submissions, "update");
    const { user, combobox } = await setup({
      distributors: new MockDistributorRepository(),
      submissions,
    });
    await selectDistributor(user, combobox, "ADE LESTARI SEJATI, PT");
    await user.click(screen.getByRole("button", { name: "Hapus Kapal 1" }));
    expect(screen.queryByText("one.pdf")).not.toBeInTheDocument();
    expect(screen.getByText("two.pdf")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    await user.click(await screen.findByRole("button", { name: "Ya, Simpan" }));
    expect(await screen.findByRole("heading", { name: "Data berhasil disimpan" })).toBeVisible();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        dokumenKapal: [expect.objectContaining({ fileId: "existing-two", fileName: "two.pdf" })],
      }),
      expect.any(Object),
    );
  });

  it("menampilkan success state hanya setelah final save selesai", async () => {
    const repositories = makeRepositories();
    let resolveSave: ((value: ArmadaKapalSubmission) => void) | undefined;
    vi.spyOn(repositories.submissions, "create").mockImplementation(
      () => new Promise<ArmadaKapalSubmission>((resolve) => { resolveSave = resolve; }),
    );
    const { user, combobox } = await setup(repositories);
    await completeValidNewForm(user, combobox);
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    await user.click(await screen.findByRole("button", { name: "Ya, Simpan" }));
    expect(screen.queryByRole("heading", { name: "Data berhasil disimpan" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Menyimpan..." })).toBeDisabled();
    await act(async () => {
      resolveSave?.({
        namaDistributor: "ABADI PUTERA WIRAJAYA, PT",
        memilikiArmadaKapal: true,
        dokumenKapal: [],
      });
    });
    expect(await screen.findByRole("heading", { name: "Data berhasil disimpan" })).toBeVisible();
  });

  it("menggunakan update dan bukan create pada edit mode", async () => {
    const { user, combobox, repositories } = await setup();
    const update = vi.spyOn(repositories.submissions, "update");
    const create = vi.spyOn(repositories.submissions, "create");
    await selectDistributor(user, combobox, "ADE LESTARI SEJATI, PT");
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    await user.click(await screen.findByRole("button", { name: "Ya, Simpan" }));
    await screen.findByRole("heading", { name: "Data berhasil disimpan" });
    expect(update).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        dokumenKapal: [expect.objectContaining({
          source: "existing",
          fileId: "existing-kapal-1",
          fileName: "bukti-kepemilikan-kapal-ade.pdf",
        })],
      }),
      expect.any(Object),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it("menampilkan loading master dan men-disable submit selama pemuatan", async () => {
    let resolveSearch: ((values: string[]) => void) | undefined;
    const distributors: DistributorRepository = {
      search: vi.fn(() => new Promise<string[]>((resolve) => { resolveSearch = resolve; })),
    };
    const repositories = { distributors, submissions: new MockArmadaKapalSubmissionRepository() };
    render(<App repositories={repositories} />);
    expect(screen.getByRole("status", { name: "Memuat daftar distributor..." })).toBeVisible();
    expect(screen.getByRole("button", { name: "Simpan Data" })).toBeDisabled();
    resolveSearch?.(["ABADI PUTERA WIRAJAYA, PT"]);
    expect(await screen.findByRole("combobox")).toBeVisible();
  });

  it("menampilkan error repository dan menyediakan retry", async () => {
    const distributors: DistributorRepository = {
      search: vi.fn().mockRejectedValue(new Error("offline")),
    };
    const repositories = { distributors, submissions: new MockArmadaKapalSubmissionRepository() };
    render(<App repositories={repositories} />);
    expect(await screen.findByText("Daftar distributor gagal dimuat. Silakan coba kembali.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeVisible();
  });

  it("menampilkan error submit dari repository dan tetap menjaga form", async () => {
    const submissions: ArmadaKapalSubmissionRepository = {
      getByDistributor: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockRejectedValue(new Error("Layanan sementara tidak tersedia.")),
      update: vi.fn(),
    };
    const { user, combobox } = await setup({
      distributors: new MockDistributorRepository(),
      submissions,
    });
    await completeValidNewForm(user, combobox);
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    await user.click(await screen.findByRole("button", { name: "Ya, Simpan" }));
    expect(await screen.findByText(/Data gagal disimpan. Layanan sementara tidak tersedia./)).toBeVisible();
    expect(screen.getByRole("form", { name: "Form Armada Kapal" })).toBeVisible();
  });

  it("repository menjaga satu submission aktif per distributor", async () => {
    const repository = new MockArmadaKapalSubmissionRepository([]);
    const submission: ArmadaKapalSubmission = {
      namaDistributor: "ABADI PUTERA WIRAJAYA, PT",
      memilikiArmadaKapal: true,
      dokumenKapal: [{ id: "one", source: "existing", namaKapal: "KM Satu", wilayahKapal: ["JAWA TIMUR"], fileName: "one.pdf" }],
    };
    await repository.create(submission);
    await expect(repository.create(submission)).rejects.toThrow("sudah tersimpan");
  });

  it("menampilkan opsi wilayah kapal sesuai provinsi distributor terpilih", async () => {
    const { user, combobox } = await setup();
    await selectDistributor(user, combobox, "ADE LESTARI SEJATI, PT");
    await user.click(screen.getByRole("combobox", { name: /wilayah kapal/i }));
    expect(await screen.findByRole("option", { name: "ACEH" })).toBeVisible();
    expect(screen.getByRole("option", { name: "SUMATERA UTARA" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "JAWA TIMUR" })).not.toBeInTheDocument();
  });

  it("mewajibkan nama kapal dan wilayah kapal sebelum submit", async () => {
    const { user, combobox } = await setup();
    await selectDistributor(user, combobox);
    await user.click(screen.getByRole("radio", { name: "Ya" }));
    await user.click(screen.getByRole("button", { name: "Simpan Data" }));
    expect(await screen.findByText("Nama kapal wajib diisi.")).toBeVisible();
    expect(screen.getByText("Wilayah kapal wajib dipilih minimal satu.")).toBeVisible();
  });

  it("tidak lagi menampilkan label mode atau helper rule lama", async () => {
    await setup();
    expect(screen.queryByText("Mode Buat Baru")).not.toBeInTheDocument();
    expect(screen.queryByText("Mode Edit")).not.toBeInTheDocument();
    expect(screen.queryByText(/tanpa armada kapal tidak perlu mengisi/i)).not.toBeInTheDocument();
  });
});
