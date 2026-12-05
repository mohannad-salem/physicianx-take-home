export function UploadScreen() {
  return (
    <div className="mx-auto w-full max-w-[1300px] px-5 pb-10 max-[900px]:px-0">
      <div className="frame">
        <div className="w-full max-w-[560px]">
          <span className="label-pill">Your CV</span>
          <h1 className="mb-2 mt-3.5 text-[40px] font-extralight leading-[1.1] tracking-[0.01em] max-[900px]:text-[32px]">
            Start with your CV
          </h1>
          <p className="mb-[26px] max-w-[46ch] text-[15px] text-muted">
            We read it, fill in your profile, and show how you fit 12 jobs. You check anything we weren&apos;t sure about.
          </p>
          <div className="drop">
            <svg
              viewBox="0 0 24 24"
              width="34"
              height="34"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="text-accent-text"
            >
              <path d="M12 15V4" />
              <path d="M7.5 8.5 12 4l4.5 4.5" />
              <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
            </svg>
            <span>Drop your CV here</span>
            <button type="button" className="pill main">
              Choose a file
            </button>
          </div>
          <p className="fine">PDF or .txt, up to 5 MB · Sent once to Google Gemini to read it · Never saved</p>
        </div>
      </div>
    </div>
  );
}
