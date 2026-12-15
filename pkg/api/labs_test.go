package api

import (
	"encoding/json"
	"net/http"
	"testing"

	"github.com/stretchr/testify/require"

	"github.com/grafana/grafana/pkg/services/featuremgmt"
	"github.com/grafana/grafana/pkg/services/org"
	"github.com/grafana/grafana/pkg/services/user"
	"github.com/grafana/grafana/pkg/web/webtest"
)

func TestGetLabsFeatureToggles(t *testing.T) {
	s := SetupAPITestServer(t, func(hs *HTTPServer) {
		hs.Features = featuremgmt.WithFeatures(featuremgmt.FlagProvisioning, "myCustomFlag")
	})

	send := func(t *testing.T, signedInUser *user.SignedInUser) *http.Response {
		t.Helper()
		req := s.NewGetRequest("/api/labs/featuretoggles")
		if signedInUser != nil {
			webtest.RequestWithSignedInUser(req, signedInUser)
		}
		resp, err := s.Send(req)
		require.NoError(t, err)
		t.Cleanup(func() { require.NoError(t, resp.Body.Close()) })
		return resp
	}

	t.Run("Not signed in should return 401 Unauthorized", func(t *testing.T) {
		require.Equal(t, http.StatusUnauthorized, send(t, nil).StatusCode)
	})

	t.Run("Signed in as editor should return 403 Forbidden", func(t *testing.T) {
		resp := send(t, &user.SignedInUser{UserID: 1, OrgID: 1, OrgRole: org.RoleEditor})
		require.Equal(t, http.StatusForbidden, resp.StatusCode)
	})

	t.Run("Signed in as org admin should list all toggles with their state", func(t *testing.T) {
		resp := send(t, &user.SignedInUser{UserID: 1, OrgID: 1, OrgRole: org.RoleAdmin})
		require.Equal(t, http.StatusOK, resp.StatusCode)

		var toggles []LabsFeatureToggle
		require.NoError(t, json.NewDecoder(resp.Body).Decode(&toggles))

		list, err := featuremgmt.GetEmbeddedFeatureList()
		require.NoError(t, err)
		require.Greater(t, len(toggles), 10)
		require.LessOrEqual(t, len(toggles), len(list.Items)+1)

		byName := make(map[string]LabsFeatureToggle, len(toggles))
		for i, toggle := range toggles {
			if i > 0 {
				require.Less(t, toggles[i-1].Name, toggle.Name, "toggles should be sorted by name")
			}
			byName[toggle.Name] = toggle
		}

		provisioning, ok := byName[featuremgmt.FlagProvisioning]
		require.True(t, ok)
		require.True(t, provisioning.Enabled)
		require.NotEmpty(t, provisioning.Description)
		require.NotEmpty(t, provisioning.Stage)
		require.False(t, provisioning.Unknown)

		custom, ok := byName["myCustomFlag"]
		require.True(t, ok)
		require.True(t, custom.Enabled)
		require.True(t, custom.Unknown)

		for name, toggle := range byName {
			if name != featuremgmt.FlagProvisioning && name != "myCustomFlag" {
				require.False(t, toggle.Enabled, "%s should not be enabled", name)
			}
		}
	})
}
