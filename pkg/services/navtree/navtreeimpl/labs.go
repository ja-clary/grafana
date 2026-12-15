package navtreeimpl

import (
	"github.com/grafana/grafana/pkg/apimachinery/identity"
	contextmodel "github.com/grafana/grafana/pkg/services/contexthandler/model"
	"github.com/grafana/grafana/pkg/services/navtree"
)

func (s *ServiceImpl) getLabsNode(c *contextmodel.ReqContext) *navtree.NavLink {
	if !c.IsSignedIn || !c.HasRole(identity.RoleAdmin) {
		return nil
	}

	return &navtree.NavLink{
		Text:       "Labs",
		Id:         navtree.NavIDLabs,
		SubTitle:   "Browse feature toggles and try them out in your browser",
		Icon:       "rocket",
		SortWeight: navtree.WeightLabs,
		IsNew:      true,
		Url:        s.cfg.AppSubURL + "/labs",
	}
}
