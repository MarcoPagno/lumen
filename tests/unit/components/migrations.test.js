import { renderToStaticMarkup } from "react-dom/server";
import useSWR from "swr";
import MigrationPage from "pages/migrations/index.js";

jest.mock("swr");

const NONE_PENDING = "Nenhuma migration pendente";

function renderWith(state) {
  useSWR.mockReturnValue({ mutate: jest.fn(), isLoading: false, ...state });
  return renderToStaticMarkup(<MigrationPage />);
}

describe("Migrations page", () => {
  test("says nothing is pending only when the list was loaded", () => {
    expect(renderWith({ data: [] })).toContain(NONE_PENDING);
    expect(renderWith({ error: new Error() })).not.toContain(NONE_PENDING);
  });
});
