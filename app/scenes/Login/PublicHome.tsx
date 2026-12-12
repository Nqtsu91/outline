import { observer } from "mobx-react";
import * as React from "react";
import { useTranslation } from "react-i18next";
import { Link, useHistory, useLocation } from "react-router-dom";
import styled from "styled-components";
import { getCookie } from "tiny-cookie";
import Icon from "@shared/components/Icon";
import { s } from "@shared/styles";
import { AvatarSize } from "~/components/Avatar";
import Button from "~/components/Button";
import ChangeLanguage from "~/components/ChangeLanguage";
import Flex from "~/components/Flex";
import Heading from "~/components/Heading";
import LoadingIndicator from "~/components/LoadingIndicator";
import PageTitle from "~/components/PageTitle";
import TeamLogo from "~/components/TeamLogo";
import Text from "~/components/Text";
import env from "~/env";
import useStores from "~/hooks/useStores";
import { client } from "~/utils/ApiClient";
import { detectLanguage } from "~/utils/language";
import Login from "./Login";

type PublicShare = {
  id: string;
  url: string;
  title: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  iconUrl: string | null;
  type: "collection" | "document";
};

type LoginLocationState = { fromPublicHome?: boolean } | undefined;

/** Path a signed-out visitor was sent away from, if any (set on logout). */
function hasPendingPostLoginPath() {
  const key = "postLoginRedirectPath";
  try {
    return !!(sessionStorage.getItem(key) || getCookie(key));
  } catch (_err) {
    return !!getCookie(key);
  }
}

/** First characters of a markdown description, as plain text. */
function excerpt(markdown: string | null, max = 180) {
  if (!markdown) {
    return "";
  }
  const text = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|\\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

function ShareIcon({ share }: { share: PublicShare }) {
  const initial = share.title.charAt(0).toUpperCase();
  if (share.iconUrl) {
    return <img src={share.iconUrl} alt="" width={28} height={28} />;
  }
  if (share.icon) {
    return (
      <Icon
        value={share.icon}
        color={share.color ?? undefined}
        initial={initial}
        size={28}
      />
    );
  }
  return <Letter $color={share.color}>{initial}</Letter>;
}

/**
 * Root page for visitors who are not signed in: the list of the workspace's
 * public documentation, with a sign-in button at the top. Falls back to the
 * regular login screen when there is nothing public to show, when the
 * visitor was sent here from a private page, or when the URL carries a
 * login notice.
 */
function PublicHome() {
  const { t } = useTranslation();
  const { auth } = useStores();
  const location = useLocation();
  const [shares, setShares] = React.useState<PublicShare[] | null>(null);
  const loginFirst =
    !!location.search || hasPendingPostLoginPath() || auth.authenticated;

  React.useEffect(() => {
    if (loginFirst) {
      return;
    }
    let cancelled = false;
    client
      .post("/shares.public")
      .then((res) => {
        if (!cancelled) {
          setShares(Array.isArray(res?.data) ? res.data : []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setShares([]);
        }
      });
    void auth.fetchConfig().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [auth, loginFirst]);

  if (loginFirst || (shares && !shares.length)) {
    return <Login />;
  }

  if (!shares) {
    return <LoadingIndicator />;
  }

  const name = auth.config?.name || env.APP_NAME;
  const loginTo = {
    pathname: "/login",
    state: { fromPublicHome: true } as LoginLocationState,
  };

  return (
    <Page>
      <ChangeLanguage locale={detectLanguage()} />
      <PageTitle title={name} />
      <Header>
        <Flex align="center" gap={10}>
          {auth.config?.logo && (
            <TeamLogo size={AvatarSize.XLarge} src={auth.config.logo} />
          )}
          <TeamName>{name}</TeamName>
        </Flex>
        <Button as={Link} to={loginTo}>
          {t("Sign in")}
        </Button>
      </Header>
      <Main>
        <Heading>{t("Public documentation")}</Heading>
        <Text as="p" type="secondary">
          {t("Browse the documentation published by {{ teamName }}.", {
            teamName: name,
          })}
        </Text>
        <Grid>
          {shares.map((share) => {
            const description = excerpt(share.description);
            const content = (
              <>
                <CardIcon>
                  <ShareIcon share={share} />
                </CardIcon>
                <div>
                  <CardTitle>{share.title || t("Untitled")}</CardTitle>
                  {description && <CardText>{description}</CardText>}
                </div>
              </>
            );
            return share.url.startsWith("/") ? (
              <Card key={share.id} as={Link} to={share.url}>
                {content}
              </Card>
            ) : (
              <Card key={share.id} href={share.url}>
                {content}
              </Card>
            );
          })}
        </Grid>
      </Main>
    </Page>
  );
}

/**
 * The sign-in screen at /login. Coming from the public home page, it offers
 * a way back to the list of public documentation.
 */
export const LoginPage = observer(function LoginPage_() {
  const location = useLocation<LoginLocationState>();
  const history = useHistory();
  const fromPublicHome = !!location.state?.fromPublicHome;
  return (
    <Login onBack={fromPublicHome ? () => history.push("/") : undefined} />
  );
});

const Page = styled.div`
  min-height: 100%;
  width: 100%;
  background: ${s("background")};
  color: ${s("text")};
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 24px;
  border-bottom: 1px solid ${s("divider")};
`;

const TeamName = styled.span`
  font-size: 18px;
  font-weight: 600;
`;

const Main = styled.main`
  max-width: 960px;
  margin: 0 auto;
  padding: 40px 24px 64px;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
  margin-top: 24px;
`;

const Card = styled.a`
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border: 1px solid ${s("divider")};
  border-radius: 8px;
  color: ${s("text")};
  text-decoration: none;
  transition:
    border-color 100ms ease-in-out,
    background 100ms ease-in-out;

  &:hover {
    border-color: ${s("inputBorderFocused")};
    background: ${s("listItemHoverBackground")};
  }
`;

const CardIcon = styled.div`
  flex-shrink: 0;
  display: flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;

  img {
    border-radius: 4px;
    object-fit: cover;
  }
`;

const Letter = styled.span<{ $color: string | null }>`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  font-weight: 600;
  color: white;
  background: ${(props) => props.$color || props.theme.accent};
`;

const CardTitle = styled.div`
  font-size: 16px;
  font-weight: 600;
  line-height: 28px;
`;

const CardText = styled.p`
  margin: 4px 0 0;
  font-size: 14px;
  color: ${s("textSecondary")};
`;

export default observer(PublicHome);
