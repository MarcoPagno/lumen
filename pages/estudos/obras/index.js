import BookShelf from "components/BookShelf.jsx";

export default function ObrasPage() {
  return (
    <BookShelf shelf="philosophy" title="Obras de filosofia">
      <p className="text-muted-foreground">
        Só entram textos de uso livre. Por isso, algumas obras estão em inglês.
      </p>
    </BookShelf>
  );
}

ObrasPage.title = "Obras de filosofia";
