import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFieldArrayReturn,
  type UseFormTrigger,
} from "react-hook-form";
import {
  MAX_DOCUMENTS,
  createDocumentId,
  type ArmadaKapalFormValues,
  type KapalDocumentField,
} from "../domain/armadaKapal";
import { FieldError, RequiredMark } from "./FormLayout";
import { WilayahMultiSelect } from "./WilayahMultiSelect";

type DocumentListProps = {
  control: Control<ArmadaKapalFormValues>;
  documents: KapalDocumentField[];
  wilayahOptions: string[];
  fieldArray: UseFieldArrayReturn<ArmadaKapalFormValues, "dokumenKapal", "fieldKey">;
  errors: FieldErrors<ArmadaKapalFormValues>;
  trigger: UseFormTrigger<ArmadaKapalFormValues>;
  disabled?: boolean;
};

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DocumentList({
  control,
  documents,
  wilayahOptions,
  fieldArray,
  errors,
  trigger,
  disabled,
}: DocumentListProps) {
  const { fields, append, remove, update } = fieldArray;
  const collectionError = typeof errors.dokumenKapal?.message === "string"
    ? errors.dokumenKapal.message
    : undefined;

  return (
    <div className="document-section" aria-labelledby="documents-label">
      <div className="field-heading">
        <div>
          <h3 id="documents-label">
            Dokumen Bukti Kepemilikan Kapal <RequiredMark />
          </h3>
          <p>Unggah PDF, JPG, JPEG, atau PNG. Maksimal 5 MB per file.</p>
        </div>
        <span className="document-counter">{fields.length}/{MAX_DOCUMENTS}</span>
      </div>

      <div className="document-list">
        {fields.map((field, index) => {
          const document = documents[index] ?? field;
          const inputId = `dokumen-kapal-${index}`;
          const errorId = `${inputId}-error`;
          const namaKapalId = `nama-kapal-${index}`;
          const namaKapalErrorId = `${namaKapalId}-error`;
          const wilayahKapalId = `wilayah-kapal-${index}`;
          const wilayahKapalLabelId = `${wilayahKapalId}-label`;
          const wilayahKapalErrorId = `${wilayahKapalId}-error`;
          const fieldError = errors.dokumenKapal?.[index] as
            | {
                namaKapal?: { message?: string };
                wilayahKapal?: { message?: string };
                file?: { message?: string };
                message?: string;
              }
            | undefined;
          const errorMessage = fieldError?.file?.message ?? fieldError?.message;
          const hasFile = document.source !== "empty";
          const fileName = document.source === "existing"
            ? document.fileName
            : document.source === "new"
              ? document.file.name
              : "";

          return (
            <article className="document-item" key={field.fieldKey}>
              <div className="document-item-header">
                <div className="ship-label">
                  <span className="ship-number" aria-hidden="true">{index + 1}</span>
                  <div>
                    <h4>Kapal {index + 1}</h4>
                    {document.source === "existing" ? (
                      <span className="stored-label">✓ Dokumen sudah tersimpan</span>
                    ) : null}
                  </div>
                </div>
                {fields.length > 1 ? (
                  <button
                    type="button"
                    className="button-text danger-text"
                    aria-label={`Hapus Kapal ${index + 1}`}
                    disabled={disabled}
                    onClick={() => {
                      remove(index);
                      void trigger("dokumenKapal");
                    }}
                  >
                    Hapus
                  </button>
                ) : null}
              </div>

              <div className="ship-fields-grid">
                <Controller
                  control={control}
                  name={`dokumenKapal.${index}.namaKapal`}
                  render={({ field: nameField, fieldState }) => (
                    <div className="field-group ship-field-group">
                      <label htmlFor={namaKapalId}>
                        Nama Kapal <RequiredMark />
                      </label>
                      <input
                        id={namaKapalId}
                        ref={nameField.ref}
                        type="text"
                        className={`text-control ${fieldState.error ? "input-error" : ""}`}
                        placeholder="Contoh: KM Bahari Nusantara"
                        value={nameField.value ?? ""}
                        disabled={disabled}
                        aria-invalid={Boolean(fieldState.error) || undefined}
                        aria-describedby={fieldState.error ? namaKapalErrorId : undefined}
                        onBlur={nameField.onBlur}
                        onChange={(event) => {
                          nameField.onChange(event.target.value);
                          window.setTimeout(() => void trigger(`dokumenKapal.${index}.namaKapal`), 0);
                        }}
                      />
                      <FieldError id={namaKapalErrorId}>
                        {fieldState.error?.message ?? fieldError?.namaKapal?.message}
                      </FieldError>
                    </div>
                  )}
                />

                <Controller
                  control={control}
                  name={`dokumenKapal.${index}.wilayahKapal`}
                  render={({ field: wilayahField, fieldState }) => (
                    <div className="field-group ship-field-group">
                      <label id={wilayahKapalLabelId} htmlFor={wilayahKapalId}>
                        Wilayah Kapal <RequiredMark />
                      </label>
                      <WilayahMultiSelect
                        id={wilayahKapalId}
                        labelledBy={wilayahKapalLabelId}
                        options={wilayahOptions}
                        value={wilayahField.value ?? []}
                        disabled={disabled}
                        invalid={Boolean(fieldState.error)}
                        describedBy={fieldState.error ? wilayahKapalErrorId : undefined}
                        onBlur={wilayahField.onBlur}
                        onChange={(selected) => {
                          wilayahField.onChange(selected);
                          window.setTimeout(() => void trigger(`dokumenKapal.${index}.wilayahKapal`), 0);
                        }}
                      />
                      <FieldError id={wilayahKapalErrorId}>
                        {fieldState.error?.message ?? fieldError?.wilayahKapal?.message}
                      </FieldError>
                    </div>
                  )}
                />
              </div>

              <input
                id={inputId}
                className="sr-only file-input"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                disabled={disabled}
                aria-invalid={Boolean(errorMessage) || undefined}
                aria-describedby={errorMessage ? errorId : undefined}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  update(index, {
                    id: document.id,
                    source: "new",
                    namaKapal: document.namaKapal ?? "",
                    wilayahKapal: document.wilayahKapal ?? [],
                    file,
                  });
                  window.setTimeout(() => void trigger("dokumenKapal"), 0);
                  event.target.value = "";
                }}
              />

              {hasFile ? (
                <div className={`file-selected ${errorMessage ? "file-error" : ""}`}>
                  <div className="file-type-icon" aria-hidden="true">{document.source === "new" && document.file.type === "application/pdf" ? "PDF" : "FILE"}</div>
                  <div className="file-details">
                    <p title={fileName}>{fileName}</p>
                    <span>{document.source === "existing" ? "Tersimpan" : "Siap disimpan"}</span>
                  </div>
                  <label className="button-text replace-file" htmlFor={inputId}>Ganti Dokumen</label>
                </div>
              ) : (
                <label className={`upload-box ${errorMessage ? "upload-error" : ""}`} htmlFor={inputId}>
                  <UploadIcon />
                  <span>Upload Dokumen</span>
                  <small>Pilih file dari perangkat</small>
                </label>
              )}
              <FieldError id={errorId}>{errorMessage}</FieldError>
            </article>
          );
        })}
      </div>

      <FieldError id="dokumen-kapal-error">{collectionError}</FieldError>
      <button
        type="button"
        className="button-secondary add-document"
        disabled={disabled || fields.length >= MAX_DOCUMENTS}
        onClick={() =>
          append({
            id: createDocumentId(),
            source: "empty",
            namaKapal: "",
            wilayahKapal: [],
          })
        }
      >
        <span aria-hidden="true">+</span>
        Tambah Dokumen Kapal
      </button>
      {fields.length >= MAX_DOCUMENTS ? (
        <p className="limit-note" role="status">Maksimal 10 dokumen kapal telah ditambahkan.</p>
      ) : null}
    </div>
  );
}
