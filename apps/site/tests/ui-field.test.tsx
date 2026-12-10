import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Field, Input, Select, Textarea } from "@/components/ui";
import { FormField } from "@/components/ui/FormField";
import { FormSelect } from "@/components/ui/FormSelect";
import { FormTextarea } from "@/components/ui/FormTextarea";

/**
 * Field with Input, Select and Textarea (DS-5).
 *
 * The label is wired to the control, the hint and error are read out with
 * it through `aria-describedby`, an error sets `aria-invalid`, and a required
 * field is marked both visibly and for assistive technology. FormField,
 * FormSelect and FormTextarea are thin wrappers now and keep their props.
 */

describe("Field", () => {
  it("labels the control and links hint and error to it", () => {
    render(
      <Field label="Email" hint="We send the receipt here." error="Enter a valid email">
        <Input name="email" defaultValue="" />
      </Field>,
    );
    const input = screen.getByLabelText(/Email/);
    const describedBy = (input.getAttribute("aria-describedby") ?? "").split(" ");
    const texts = describedBy.map((id) => document.getElementById(id)?.textContent);
    expect(texts).toContain("We send the receipt here.");
    expect(texts).toContain("Enter a valid email");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email");
  });

  it("is valid and undescribed with no hint or error", () => {
    render(
      <Field label="Name">
        <Input name="name" defaultValue="" />
      </Field>,
    );
    const input = screen.getByLabelText("Name");
    expect(input).toHaveAttribute("aria-invalid", "false");
    expect(input).not.toHaveAttribute("aria-describedby");
  });

  it("marks a required field visibly and with aria-required", () => {
    render(
      <Field label="Phone" required>
        <Input name="phone" defaultValue="" />
      </Field>,
    );
    const input = screen.getByLabelText(/Phone/);
    expect(input).toHaveAttribute("aria-required", "true");
    expect(screen.getByText("*")).toBeInTheDocument();
  });

  it("disables the control", () => {
    render(
      <Field label="Code" disabled>
        <Input name="code" defaultValue="" />
      </Field>,
    );
    expect(screen.getByLabelText("Code")).toBeDisabled();
  });

  it("uses the control and error tokens for borders", () => {
    const { rerender } = render(
      <Field label="City">
        <Input name="city" defaultValue="" />
      </Field>,
    );
    expect(screen.getByLabelText("City")).toHaveClass("border-control", "rounded-input");
    rerender(
      <Field label="City" error="Required">
        <Input name="city" defaultValue="" />
      </Field>,
    );
    expect(screen.getByLabelText("City")).toHaveClass("border-error-border");
  });

  it("works with Select and Textarea", () => {
    render(
      <>
        <Field label="State" error="Pick one">
          <Select name="state" defaultValue="" options={[{ value: "", label: "Choose" }, { value: "NA", label: "Nasarawa" }]} />
        </Field>
        <Field label="Notes" hint="Optional">
          <Textarea name="notes" defaultValue="" />
        </Field>
      </>,
    );
    const select = screen.getByLabelText("State");
    expect(select.tagName).toBe("SELECT");
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("option", { name: "Nasarawa" })).toBeInTheDocument();
    const notes = screen.getByLabelText("Notes");
    expect(notes.tagName).toBe("TEXTAREA");
    expect(document.getElementById(notes.getAttribute("aria-describedby")!)).toHaveTextContent("Optional");
  });
});

describe("Input takes a ref (BF-4)", () => {
  it("hands the native input to a ref, as React 19 passes it as a prop", () => {
    const ref = createRef<HTMLInputElement>();
    render(
      <Field label="Quantity">
        <Input ref={ref} name="quantity" />
      </Field>,
    );
    expect(ref.current).toBe(screen.getByRole("textbox", { name: "Quantity" }));
    ref.current?.focus();
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveFocus();
  });

  it("takes a callback ref too", () => {
    let found: HTMLInputElement | null = null;
    render(<Input aria-label="Search" ref={(node: HTMLInputElement | null) => { found = node; }} />);
    expect(found).toBe(screen.getByRole("textbox", { name: "Search" }));
  });
});

describe("the older form components keep their contract", () => {
  it("FormField: id is the name, error id is <name>-error, onChange and onBlur fire", async () => {
    const onChange = vi.fn();
    const onBlur = vi.fn();
    render(
      <FormField label="Full name" name="full_name" value="" onChange={onChange} onBlur={onBlur} error="Too short" required />,
    );
    const input = screen.getByLabelText(/Full name/);
    expect(input).toHaveAttribute("id", "full_name");
    expect(input).toHaveAttribute("name", "full_name");
    expect(input).toHaveAttribute("aria-describedby", "full_name-error");
    expect(screen.getByRole("alert")).toHaveAttribute("id", "full_name-error");
    await userEvent.type(input, "a");
    expect(onChange).toHaveBeenCalled();
    await userEvent.tab();
    expect(onBlur).toHaveBeenCalled();
  });

  it("FormSelect renders its options and its error", () => {
    render(
      <FormSelect
        label="Role"
        name="role"
        value="STAFF"
        onChange={vi.fn()}
        options={[
          { value: "CUSTOMER", label: "Customer" },
          { value: "STAFF", label: "Staff" },
        ]}
        error="Choose a role"
      />,
    );
    const select = screen.getByLabelText("Role") as HTMLSelectElement;
    expect(select.value).toBe("STAFF");
    expect(select).toHaveAttribute("aria-describedby", "role-error");
  });

  it("FormTextarea shows its character count", () => {
    render(<FormTextarea label="Message" name="message" value="hello" onChange={vi.fn()} maxLength={500} rows={6} />);
    const textarea = screen.getByLabelText("Message");
    expect(textarea).toHaveAttribute("rows", "6");
    expect(textarea).toHaveAttribute("maxLength", "500");
    expect(screen.getByText("5/500")).toBeInTheDocument();
  });
});
