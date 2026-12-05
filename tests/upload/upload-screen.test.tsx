import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { setSink, type AnalyticsEvent } from "@/lib/analytics";
import { ERROR_COPY, type CvErrorKind } from "@/lib/ai/contract";
import { cvFileType, formatSize, refuseFile } from "@/lib/ai/file-check";
import { PROFILE_KEY, summarise } from "@/lib/profile";
import { readExpected, toProfile } from "../profile/fixture-profile";

const profile = () => toProfile(readExpected("cv-02-rafael-montes-vega.json"));
const okBody = () => ({ ok: true, profile: profile() });
const failBody = (kind: CvErrorKind) => ({ ok: false, error: { kind, message: "RAW stack trace 500", how: "x" } });
const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));

let events: AnalyticsEvent[] = [];
let fetchMock: ReturnType<typeof vi.fn>;

function chooseFile(file: File) {
  fireEvent.change(screen.getByTestId("file-input"), { target: { files: [file] } });
}
const pdf = () => new File(["%PDF"], "cv-02-rafael.pdf", { type: "application/pdf" });

beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = "dark";
  events = [];
  setSink((e) => events.push(e));
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  setSink();
});

describe("file checks (criteria 2 and 3)", () => {
  it("accepts a PDF or .txt up to 5 MB and refuses anything else", () => {
    expect(cvFileType({ name: "CV.PDF", type: "" })).toBe("pdf");
    expect(cvFileType({ name: "cv.txt", type: "text/plain" })).toBe("txt");
    expect(refuseFile({ name: "a.pdf", type: "application/pdf", size: 5 * 1024 * 1024 })).toBeNull();
    expect(refuseFile({ name: "a.pdf", type: "application/pdf", size: 5 * 1024 * 1024 + 1 })).toBe("too_big");
    expect(refuseFile({ name: "a.docx", type: "application/msword", size: 10 })).toBe("wrong_type");
    expect(formatSize(37 * 1024)).toBe("37 KB");
    expect(formatSize(12 * 1024 * 1024)).toBe("12 MB");
  });
});

describe("upload screen", () => {
  it("shows the empty state with the drop box and the fine print", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { name: "Start with your CV" })).toBeInTheDocument();
    expect(screen.getByText("Drop your CV here")).toBeInTheDocument();
    expect(screen.getByText(/PDF or .txt, up to 5 MB · Sent once to Google Gemini to read it · Never saved/)).toBeInTheDocument();
  });

  it("a dragged file gives 'Drop to read it'", () => {
    render(<Home />);
    const frame = screen.getByText("Drop your CV here").closest(".frame")!;
    fireEvent.dragOver(frame, { dataTransfer: { files: [] } });
    expect(screen.getByText("Drop to read it")).toBeInTheDocument();
  });

  it("refuses a wrong file type in the browser before any call", async () => {
    render(<Home />);
    chooseFile(new File(["x"], "photo-cv.docx", { type: "application/msword" }));
    expect(await screen.findByText("“photo-cv.docx” isn't a PDF or a .txt file.")).toBeInTheDocument();
    expect(screen.getByText("Not a PDF or .txt")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose a file" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(events.map((e) => e.data)).toEqual([{ success: false, fileType: "other", seconds: 0, errorKind: "wrong_type" }]);
  });

  it("refuses a file over 5 MB in the browser before any call", async () => {
    render(<Home />);
    const big = new File(["x"], "cv-scan.pdf", { type: "application/pdf" });
    Object.defineProperty(big, "size", { value: 12 * 1024 * 1024 });
    chooseFile(big);
    expect(await screen.findByText("“cv-scan.pdf” is 12 MB, over the 5 MB limit.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(events[0].data).toMatchObject({ success: false, errorKind: "too_big", fileType: "pdf" });
  });

  it("while reading: file name and size, seconds, three steps, no Cancel, no second upload", async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)));
    render(<Home />);
    chooseFile(pdf());
    expect(await screen.findByText("cv-02-rafael.pdf")).toBeInTheDocument();
    expect(screen.getByText("1 KB")).toBeInTheDocument();
    expect(screen.getByLabelText("0 seconds so far")).toBeInTheDocument();
    for (const step of ["Reading your CV", "Pulling out your training and licences", "Checking what's unclear"]) {
      expect(screen.getByText(step, { exact: false })).toBeInTheDocument();
    }
    expect(screen.getByText("Next, you'll see your profile with anything to check marked.")).toBeInTheDocument();
    // the theme switch is the only button left: no Choose a file, no Cancel
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Switch light or dark"]);
    expect(screen.queryByText(/remaining|estimate|about \d+ s/i)).toBeNull();
    // a second pick while reading does nothing
    expect(screen.queryByTestId("file-input")).toBeInTheDocument();
    chooseFile(pdf());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => resolve(new Response(JSON.stringify(failBody("unreadable")))));
  });

  it("the seconds counter counts up", async () => {
    vi.useFakeTimers();
    try {
      fetchMock.mockReturnValue(new Promise(() => {}));
      render(<Home />);
      chooseFile(pdf());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6000);
      });
      expect(screen.getByLabelText("6 seconds so far")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("success: opens the review screen with 'read in N s', saves the profile, fires cv_extracted once", async () => {
    fetchMock.mockImplementation(() => json(okBody()));
    render(<Home />);
    chooseFile(new File(["cv text"], "cv.txt", { type: "text/plain" }));
    await waitFor(() => expect(screen.getByLabelText("Your profile")).toBeInTheDocument());
    expect(screen.getByText(/read in \d+ s/)).toBeInTheDocument();
    const call = fetchMock.mock.calls[0];
    expect(call[0]).toBe("/api/extract");
    expect((call[1].body as FormData).get("file")).toBeInstanceOf(File);
    expect(events).toHaveLength(1);
    const { toCheck, missing } = summarise(profile());
    expect(events[0]).toMatchObject({ name: "cv_extracted", data: { success: true, fileType: "txt", toCheck, missing } });
    const saved = JSON.parse(localStorage.getItem(PROFILE_KEY)!);
    expect(typeof saved.profile.flags.readSeconds).toBe("number");
  });

  it.each(["no_key", "free_limit", "cannot_reach_gemini", "incomplete_answer"] as const)(
    "%s: its own box, no raw text, Try again re-sends the same file, never stored",
    async (kind) => {
      fetchMock.mockImplementationOnce(() => json(failBody(kind))).mockImplementationOnce(() => json(okBody()));
      render(<Home />);
      const file = pdf();
      chooseFile(file);
      expect(await screen.findByText(ERROR_COPY[kind].tag)).toBeInTheDocument();
      expect(screen.getByText(ERROR_COPY[kind].message)).toBeInTheDocument();
      expect(document.body.textContent).not.toMatch(/RAW|stack|500/);
      expect(screen.getByText("Drop another file here")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Choose another file" })).toBeInTheDocument();
      expect(events.at(-1)?.data).toMatchObject({ success: false, errorKind: kind });
      expect(localStorage.length).toBe(0);

      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      await waitFor(() => expect(screen.getByLabelText("Your profile")).toBeInTheDocument());
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect((fetchMock.mock.calls[1][1].body as FormData).get("file")).toBe(file);
    },
  );

  it("shows the GEMINI_API_KEY hint as code", async () => {
    fetchMock.mockImplementation(() => json(failBody("no_key")));
    render(<Home />);
    chooseFile(pdf());
    expect((await screen.findByText("GEMINI_API_KEY")).tagName).toBe("CODE");
  });

  it("a network failure reads as 'Can't reach Gemini', not a raw error", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<Home />);
    chooseFile(pdf());
    expect(await screen.findByText("Can't reach Gemini")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Failed to fetch/);
  });

  it("an answer that is not JSON reads as 'Answer incomplete'", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response("<html>502 Bad Gateway</html>")));
    render(<Home />);
    chooseFile(pdf());
    expect(await screen.findByText("Answer incomplete")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/502|Bad Gateway/);
  });

  it("not a physician's CV: only 'Choose another file', nothing saved, no Try again", async () => {
    fetchMock.mockImplementation(() => json(failBody("not_a_physician_cv")));
    render(<Home />);
    chooseFile(pdf());
    expect(await screen.findByText("This doesn't look like a physician's CV.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose another file" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1); // no experience-fit call
    expect(events[0].data).toMatchObject({ success: false, errorKind: "not_a_physician_cv" });
  });

  it("a dropped file is read the same way as a chosen one", async () => {
    fetchMock.mockImplementation(() => json(okBody()));
    render(<Home />);
    const frame = screen.getByText("Drop your CV here").closest(".frame")!;
    fireEvent.drop(frame, { dataTransfer: { files: [pdf()] } });
    await waitFor(() => expect(screen.getByLabelText("Your profile")).toBeInTheDocument());
  });

  it("a saved profile opens the review screen, not the upload screen", () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ version: 1, profile: profile() }));
    render(<Home />);
    expect(screen.getByLabelText("Your profile")).toBeInTheDocument();
    expect(screen.queryByText("Start with your CV")).toBeNull();
  });
});
