package navtreeimpl

import (
	"net/http"
	"testing"

	"github.com/stretchr/testify/require"

	contextmodel "github.com/grafana/grafana/pkg/services/contexthandler/model"
	"github.com/grafana/grafana/pkg/services/navtree"
	"github.com/grafana/grafana/pkg/services/org"
	"github.com/grafana/grafana/pkg/services/user"
	"github.com/grafana/grafana/pkg/setting"
	"github.com/grafana/grafana/pkg/web"
)

func TestGetLabsNode(t *testing.T) {
	httpReq, _ := http.NewRequest(http.MethodGet, "", nil)
	service := ServiceImpl{cfg: setting.NewCfg()}
	service.cfg.AppSubURL = "/grafana"

	reqCtx := func(signedIn bool, role org.RoleType) *contextmodel.ReqContext {
		return &contextmodel.ReqContext{
			IsSignedIn:   signedIn,
			SignedInUser: &user.SignedInUser{UserID: 1, OrgID: 1, OrgRole: role},
			Context:      &web.Context{Req: httpReq},
		}
	}

	t.Run("Should return the Labs section with a New badge for org admins", func(t *testing.T) {
		node := service.getLabsNode(reqCtx(true, org.RoleAdmin))
		require.NotNil(t, node)
		require.Equal(t, navtree.NavIDLabs, node.Id)
		require.Equal(t, "Labs", node.Text)
		require.Equal(t, "/grafana/labs", node.Url)
		require.True(t, node.IsNew)
		require.Greater(t, node.SortWeight, int64(navtree.WeightDataConnections))
		require.Less(t, node.SortWeight, int64(navtree.WeightConfig))
	})

	t.Run("Should not return the Labs section for editors and viewers", func(t *testing.T) {
		require.Nil(t, service.getLabsNode(reqCtx(true, org.RoleEditor)))
		require.Nil(t, service.getLabsNode(reqCtx(true, org.RoleViewer)))
	})

	t.Run("Should not return the Labs section for anonymous users", func(t *testing.T) {
		require.Nil(t, service.getLabsNode(reqCtx(false, org.RoleAdmin)))
	})
}
