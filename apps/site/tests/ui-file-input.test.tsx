import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { FileInput } from "@/components/ui";

/**
 * FileInput (BF-4, `product-docs/16_FINDINGS_SPEC.md`): a labelled button
 * that opens the file picker, shows the chosen file's name and accepts the
 * same `accept` list. It replaces the back office's hand-made file inputs;
 * each screen keeps its own upload code in `onChange`.
 */

const png = (name = "hens.png") => new File([new Uint8Array(10)], name, { type: "image/png" });

describe("FileInput", () => {
  it("is a labelled button for the native file input", () => {
    render(<FileInput buttonLabel="Choose a photograph" accept="image/png,image/jpeg" onChange={() => {}} />);
    const input = screen.getByLabelText("Choose a photograph");
    expect(input).toHaveAttribute("type", "file");
    expect(input).toHaveAttribute("accept", "image/png,image/jpeg");
    // The native control is visually hidden; the label is what is seen and pressed.
    expect(input).toHaveClass("sr-only");
    const button = screen.getByText("Choose a photograph").closest("label")!;
    expect(button).toHaveClass("min-h-11", "cursor-pointer");
  });

  it("joins a field's own label: both name the input", () => {
    render(
      <>
        <label htmlFor="cover">Cover photograph</label>
        <FileInput id="cover" buttonLabel="Choose a photograph" onChange={() => {}} />
      </>,
    );
    expect(screen.getByLabelText("Cover photograph")).toBe(screen.getByLabelText("Choose a photograph"));
  });

  it("shows the chosen file's name, and says when there is none", async () => {
    const onChange = vi.fn();
    render(<FileInput buttonLabel="Choose a photograph" onChange={onChange} />);
    const input = screen.getByLabelText("Choose a photograph");
    expect(screen.getByText("No file chosen")).toBeInTheDocument();

    await userEvent.upload(input, png());

    expect(screen.getByText("hens.png")).toBeInTheDocument();
    expect(input).toHaveAccessibleDescription("hens.png");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0].target.files[0].name).toBe("hens.png");
  });

  it("names every file when several are chosen", async () => {
    render(<FileInput buttonLabel="Choose photographs" multiple onChange={() => {}} />);
    await userEvent.upload(screen.getByLabelText("Choose photographs"), [png("a.png"), png("b.png")]);
    expect(screen.getByText("a.png, b.png")).toBeInTheDocument();
  });

  it("can leave the name out where the screen shows what was chosen itself", async () => {
    render(<FileInput buttonLabel="Upload photographs" showName={false} onChange={() => {}} />);
    await userEvent.upload(screen.getByLabelText("Upload photographs"), png());
    expect(screen.queryByText("hens.png")).not.toBeInTheDocument();
    expect(screen.queryByText("No file chosen")).not.toBeInTheDocument();
  });

  it("takes a ref to the native input, so a screen can clear it", () => {
    const ref = createRef<HTMLInputElement>();
    render(<FileInput ref={ref} buttonLabel="Choose a photograph" onChange={() => {}} />);
    expect(ref.current).toBe(screen.getByLabelText("Choose a photograph"));
  });

  it("is disabled, and shows a spinner while loading", () => {
    const { rerender } = render(<FileInput buttonLabel="Upload" disabled onChange={() => {}} />);
    expect(screen.getByLabelText("Upload")).toBeDisabled();
    expect(screen.getByText("Upload").closest("label")).toHaveClass("cursor-not-allowed");

    rerender(<FileInput buttonLabel="Uploading…" loading onChange={() => {}} />);
    expect(screen.getByLabelText("Uploading…")).toBeDisabled();
    expect(screen.getByText("Uploading…").closest("label")!.querySelector(".animate-spin")).not.toBeNull();
  });
});
